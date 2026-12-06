"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { AreaDireito, CobrancaConsultivo, StatusConsultivo } from "@prisma/client";
import { db } from "@/lib/db";
import { exigir, usuarioAtual } from "@/lib/auth";
import { pode, podeEditarProcesso } from "@/lib/permissoes";
import { registrar } from "@/lib/auditoria";
import { hojeSP, lerData, lerDataHora, lerNumero } from "@/lib/formatos";
import { ETAPAS_PADRAO, formatarHoras, lerHoras, resumirTimesheet } from "@/lib/consultivo";
import type { EstadoForm } from "@/components/Formulario";
import { conferirDuploComando } from "@/lib/duplo-comando";
import { duploComandoAtivo, impactosConsultivo } from "@/lib/exclusoes";

const texto = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");
const valor = z.preprocess(
  (v) => (typeof v === "string" && v.trim() ? (lerNumero(v) ?? NaN) : null),
  z.number({ error: "Valor inválido." }).nonnegative("Valor inválido.").nullable(),
);

const esquema = z.object({
  titulo: z.string().trim().min(3, "Informe o título do caso ou demanda."),
  tipoServico: z.string().trim().min(1, "Escolha o tipo de serviço."),
  area: z.nativeEnum(AreaDireito),
  clienteId: z.string().min(1, "Escolha o cliente."),
  responsavelId: z.string().min(1, "Escolha o responsável."),
  status: z.nativeEnum(StatusConsultivo).default("ABERTO"),
  cobranca: z.nativeEnum(CobrancaConsultivo),
  valorHora: valor,
  valorFixo: valor,
  horasEstimadas: valor,
  pasta: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : null), z.string().nullable()),
  descricao: z.preprocess((v) => (typeof v === "string" && v.trim() ? v.trim() : null), z.string().nullable()),
});

function ler(dados: FormData) {
  const r = esquema.safeParse(Object.fromEntries(dados));
  if (!r.success) return { erro: r.error.issues[0].message } as const;
  return { dados: { ...r.data, prazoEntrega: lerData(dados.get("prazoEntrega")) } } as const;
}

function revalidar(id: string, clienteId?: string) {
  revalidatePath(`/consultivo/${id}`);
  revalidatePath("/consultivo");
  revalidatePath("/agenda");
  revalidatePath("/");
  if (clienteId) revalidatePath(`/clientes/${clienteId}`);
}

export async function criarConsultivo(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await usuarioAtual();
  if (!pode(usuario.perfil, "processos:editar_proprios")) return { erro: "Seu perfil não pode abrir casos consultivos." };
  const lido = ler(dados);
  if ("erro" in lido) return { erro: lido.erro };
  if (!pode(usuario.perfil, "processos:editar_todos") && lido.dados.responsavelId !== usuario.id) {
    return { erro: "Você só pode abrir casos sob sua responsabilidade." };
  }
  const { id } = await db.consultivo.create({
    data: { ...lido.dados, etapas: { create: ETAPAS_PADRAO.map((descricao, ordem) => ({ descricao, ordem })) } },
  });
  await registrar(usuario.id, "criar", "Consultivo", id);
  redirect(`/consultivo/${id}`);
}

async function exigirEdicao(id: string) {
  const usuario = await usuarioAtual();
  const caso = await db.consultivo.findUniqueOrThrow({ where: { id } });
  if (!podeEditarProcesso(usuario.perfil, usuario.id, caso.responsavelId)) {
    throw new Error("Somente o responsável ou o sócio altera este caso.");
  }
  return { usuario, caso };
}

export async function editarConsultivo(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const { usuario, caso } = await exigirEdicao(id);
  const lido = ler(dados);
  if ("erro" in lido) return { erro: lido.erro };
  if (!pode(usuario.perfil, "processos:editar_todos") && lido.dados.responsavelId !== caso.responsavelId) {
    return { erro: "Somente o sócio transfere o caso para outro responsável." };
  }
  const concluido = lido.dados.status === "CONCLUIDO";
  await db.consultivo.update({
    where: { id },
    data: { ...lido.dados, concluidoEm: concluido ? (caso.concluidoEm ?? new Date()) : null },
  });
  await registrar(usuario.id, "editar", "Consultivo", id);
  revalidar(id, caso.clienteId);
  return { ok: "Caso atualizado." };
}

// ---------- Procedimento interno ----------

export async function alternarEtapa(etapaId: string) {
  const usuario = await exigir("prazos:criar");
  const etapa = await db.etapaConsultivo.findUniqueOrThrow({ where: { id: etapaId } });
  const feita = !etapa.feita;
  await db.etapaConsultivo.update({
    where: { id: etapaId },
    data: { feita, feitaEm: feita ? new Date() : null, feitaPor: feita ? usuario.nome : null },
  });
  await registrar(usuario.id, feita ? "concluir_etapa" : "reabrir_etapa", "Consultivo", etapa.consultivoId, { etapa: etapa.descricao });
  revalidar(etapa.consultivoId);
}

export async function adicionarEtapa(consultivoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await exigir("prazos:criar");
  const descricao = texto(dados.get("descricao"));
  if (!descricao) return { erro: "Descreva a etapa." };
  const ultima = await db.etapaConsultivo.aggregate({ where: { consultivoId }, _max: { ordem: true } });
  await db.etapaConsultivo.create({ data: { consultivoId, descricao, ordem: (ultima._max.ordem ?? -1) + 1 } });
  await registrar(usuario.id, "criar_etapa", "Consultivo", consultivoId, { etapa: descricao });
  revalidar(consultivoId);
  return {};
}

// ---------- Agenda ----------

const TIPOS_AGENDA = ["PRAZO", "TAREFA", "LEMBRETE", "REUNIAO"] as const;

/** Prazo interno, providência, lembrete ou reunião do caso, na agenda do responsável (e do sócio, se marcado). */
export async function agendarNoConsultivo(consultivoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await exigir("prazos:criar");
  const caso = await db.consultivo.findUnique({ where: { id: consultivoId }, select: { id: true, titulo: true, clienteId: true } });
  if (!caso) return { erro: "Caso não encontrado." };
  const tipo = texto(dados.get("tipo")) as (typeof TIPOS_AGENDA)[number];
  if (!TIPOS_AGENDA.includes(tipo)) return { erro: "Escolha o tipo." };
  const titulo = texto(dados.get("titulo"));
  if (!titulo) return { erro: "Informe o título." };
  const responsavelId = texto(dados.get("responsavelId"));
  if (!responsavelId) return { erro: "Escolha o responsável." };
  const dia = texto(dados.get("data"));
  const inicio = tipo === "PRAZO" ? lerData(dia) : lerDataHora(`${dia}T${texto(dados.get("hora")) || "09:00"}`);
  if (!inicio) return { erro: "Informe a data." };
  const compartilhadoCliente = dados.get("compartilhadoCliente") === "1";
  const descricao = [texto(dados.get("descricao")), `Consultivo: ${caso.titulo}`].filter(Boolean).join("\n");
  const socios = dados.get("incluirSocio")
    ? await db.usuario.findMany({ where: { perfil: "SOCIO", ativo: true }, select: { id: true } })
    : [];
  const pessoas = [...new Set([responsavelId, ...socios.map((s) => s.id)])];
  for (const pessoa of pessoas) {
    // Prazo interno não depende de cálculo do diário: já nasce confirmado.
    const c = await db.compromisso.create({
      data: { tipo, titulo, descricao, inicio, confirmado: true, consultivoId, compartilhadoCliente, responsavelId: pessoa },
    });
    await registrar(usuario.id, "criar", "Compromisso", c.id, { consultivo: consultivoId });
  }
  revalidar(consultivoId, caso.clienteId);
  return { ok: `Agendado para ${pessoas.length} pessoa(s)${compartilhadoCliente ? ", compartilhado com o cliente" : ", interno"}.` };
}

export async function alternarCompartilhamento(compromissoId: string) {
  const usuario = await exigir("prazos:criar");
  const c = await db.compromisso.findUniqueOrThrow({ where: { id: compromissoId } });
  await db.compromisso.update({ where: { id: compromissoId }, data: { compartilhadoCliente: !c.compartilhadoCliente } });
  await registrar(usuario.id, c.compartilhadoCliente ? "tornar_interno" : "compartilhar_cliente", "Compromisso", compromissoId);
  if (c.consultivoId) revalidar(c.consultivoId);
}

// ---------- Timesheet ----------

export async function apontarHoras(consultivoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await usuarioAtual();
  const caso = await db.consultivo.findUnique({ where: { id: consultivoId }, select: { valorHora: true, cobranca: true, status: true } });
  if (!caso) return { erro: "Caso não encontrado." };
  if (caso.status === "CANCELADO") return { erro: "Caso cancelado não recebe horas." };
  const data = lerData(dados.get("data"));
  if (!data) return { erro: "Informe a data." };
  const minutos = lerHoras(dados.get("horas"));
  if (!minutos) return { erro: "Horas inválidas. Use, por exemplo, 1:30, 1h30 ou 1,5." };
  const atividade = texto(dados.get("atividade"));
  if (!atividade) return { erro: "Descreva a atividade." };
  // O sócio pode lançar horas de outra pessoa; os demais lançam as próprias.
  const outro = texto(dados.get("usuarioId"));
  const usuarioId = outro && pode(usuario.perfil, "processos:editar_todos") ? outro : usuario.id;
  const a = await db.apontamento.create({
    data: {
      consultivoId,
      usuarioId,
      data,
      minutos,
      atividade,
      faturavel: dados.get("faturavel") === "1" && caso.cobranca !== "PRO_BONO",
      valorHora: caso.valorHora,
    },
  });
  await registrar(usuario.id, "criar", "Apontamento", a.id, { consultivo: consultivoId, minutos });
  revalidar(consultivoId);
  return { ok: `${formatarHoras(minutos)} lançadas.` };
}

export async function excluirApontamento(id: string) {
  const usuario = await usuarioAtual();
  const a = await db.apontamento.findUniqueOrThrow({ where: { id } });
  if (a.faturadoEm || a.calculoId) throw new Error("Horas já faturadas ou incluídas em cálculo aprovado não podem ser excluídas.");
  if (a.usuarioId !== usuario.id && !pode(usuario.perfil, "processos:editar_todos")) {
    throw new Error("Você só exclui as próprias horas.");
  }
  await db.apontamento.delete({ where: { id } });
  await registrar(usuario.id, "excluir", "Apontamento", id, { minutos: a.minutos, atividade: a.atividade });
  if (a.consultivoId) revalidar(a.consultivoId);
  if (a.processoId) revalidatePath(`/processos/${a.processoId}`);
}

/** Gera no financeiro o honorário a receber das horas faturáveis ainda não faturadas. */
export async function faturarHoras(consultivoId: string): Promise<EstadoForm> {
  const usuario = await exigir("financeiro:editar");
  const caso = await db.consultivo.findUnique({
    where: { id: consultivoId },
    include: { apontamentos: { where: { faturavel: true, faturadoEm: null, calculoId: null, id: { notIn: await apontamentosEmCalculo() } } } },
  });
  if (!caso) return { erro: "Caso não encontrado." };
  const r = resumirTimesheet(caso.apontamentos);
  if (!r.aFaturarMin) return { erro: "Não há horas faturáveis pendentes." };
  if (!r.aFaturarValor) return { erro: "Informe o valor da hora no caso antes de faturar." };
  const agora = new Date();
  await db.$transaction([
    db.lancamento.create({
      data: {
        tipo: "RECEITA",
        subtipo: "Honorário",
        descricao: `Honorários consultivos por hora: ${caso.titulo} (${formatarHoras(r.aFaturarMin)})`,
        valor: r.aFaturarValor,
        vencimento: lerData(hojeSP())!,
        clienteId: caso.clienteId,
        consultivoId,
      },
    }),
    db.apontamento.updateMany({ where: { id: { in: caso.apontamentos.map((a) => a.id) } }, data: { faturadoEm: agora } }),
  ]);
  await registrar(usuario.id, "faturar_horas", "Consultivo", consultivoId, { minutos: r.aFaturarMin, valor: r.aFaturarValor });
  revalidar(consultivoId);
  revalidatePath("/financeiro");
  return { ok: "Honorário lançado no financeiro, a receber." };
}

/** Horas já levadas a um cálculo de honorários: são cobradas pela aprovação do cálculo, não aqui. */
async function apontamentosEmCalculo() {
  const itens = await db.itemCalculo.findMany({ where: { apontamentoId: { not: null } }, select: { apontamentoId: true } });
  return itens.map((i) => i.apontamentoId!);
}

// ---------- Custas e despesas ----------

export async function lancarDespesa(consultivoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await exigir("prazos:criar");
  const caso = await db.consultivo.findUnique({ where: { id: consultivoId }, select: { clienteId: true } });
  if (!caso) return { erro: "Caso não encontrado." };
  const vencimento = lerData(dados.get("data"));
  if (!vencimento) return { erro: "Informe a data." };
  const subtipo = texto(dados.get("subtipo")) || "Outra despesa";
  const descricao = texto(dados.get("descricao")) || subtipo;
  const v = lerNumero(dados.get("valor"));
  if (!v || v <= 0) return { erro: "Informe o valor." };
  const reembolsavel = dados.get("reembolsavel") === "1";
  const paga = dados.get("paga") === "1";
  const l = await db.lancamento.create({
    data: {
      tipo: "DESPESA",
      subtipo,
      descricao,
      valor: v,
      vencimento,
      status: paga ? "PAGO" : "ABERTO",
      pagamento: paga ? vencimento : null,
      reembolsavel,
      statusReembolso: reembolsavel ? "lançada" : null,
      clienteId: caso.clienteId,
      consultivoId,
    },
  });
  await registrar(usuario.id, "criar", "Lancamento", l.id, { consultivo: consultivoId });
  revalidar(consultivoId);
  revalidatePath("/financeiro");
  return { ok: "Despesa lançada." };
}

export async function excluirConsultivo(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const { usuario } = await exigirEdicao(id);
  const erro = conferirDuploComando(dados, await duploComandoAtivo("casos"));
  if (erro) return { erro };
  const impactos = await impactosConsultivo(id);
  if (impactos.bloqueio) return { erro: impactos.bloqueio };
  const caso = await db.consultivo.delete({ where: { id }, select: { titulo: true } });
  await registrar(usuario.id, "excluir", "Consultivo", id, { ...caso, ...impactos });
  revalidatePath("/consultivo");
  redirect("/consultivo");
}
