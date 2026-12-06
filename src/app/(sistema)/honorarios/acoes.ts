"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { TipoItemCalculo } from "@prisma/client";
import { db } from "@/lib/db";
import { exigir } from "@/lib/auth";
import { registrar } from "@/lib/auditoria";
import { formatarData, hojeSP, lerData, lerNumero } from "@/lib/formatos";
import { lerHoras } from "@/lib/consultivo";
import { parcelar, totalizar } from "@/lib/calculo-honorarios";
import type { EstadoForm } from "@/components/Formulario";

const texto = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

async function revalidar(id: string) {
  const c = await db.calculoHonorarios.findUnique({ where: { id }, select: { clienteId: true, processoId: true, consultivoId: true } });
  revalidatePath(`/honorarios/${id}`);
  revalidatePath("/honorarios");
  if (c) {
    revalidatePath(`/clientes/${c.clienteId}`);
    if (c.processoId) revalidatePath(`/processos/${c.processoId}`);
    if (c.consultivoId) revalidatePath(`/consultivo/${c.consultivoId}`);
  }
}

/** Só rascunho ou enviado pode mudar; aprovado e recusado ficam como estão. */
async function editavel(id: string) {
  const c = await db.calculoHonorarios.findUnique({ where: { id } });
  if (!c) return { erro: "Cálculo não encontrado." } as const;
  if (c.status === "APROVADO" || c.status === "RECUSADO") return { erro: "Cálculo aprovado ou recusado não pode ser alterado." } as const;
  return { calculo: c } as const;
}

export async function criarCalculo(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await exigir("financeiro:ver");
  const titulo = texto(dados.get("titulo"));
  if (titulo.length < 3) return { erro: "Informe o título do cálculo." };
  const processoId = texto(dados.get("processoId")) || null;
  const consultivoId = texto(dados.get("consultivoId")) || null;
  let clienteId = texto(dados.get("clienteId"));
  // A pasta vinculada define o cliente, se ele não foi escolhido.
  if (consultivoId) {
    const c = await db.consultivo.findUnique({ where: { id: consultivoId }, select: { clienteId: true } });
    if (!c) return { erro: "Caso consultivo não encontrado." };
    clienteId ||= c.clienteId;
  }
  if (processoId && !clienteId) {
    const pc = await db.processoCliente.findFirst({ where: { processoId, ehCliente: true }, orderBy: { principal: "desc" } });
    clienteId = pc?.clienteId ?? "";
  }
  if (!clienteId) return { erro: "Escolha o cliente (ou um processo que tenha cliente vinculado)." };
  const { id } = await db.calculoHonorarios.create({
    data: {
      titulo,
      clienteId,
      processoId,
      consultivoId,
      elaboradoPorId: usuario.id,
      validade: lerData(dados.get("validade")),
      observacoes: texto(dados.get("observacoes")) || null,
    },
  });
  await registrar(usuario.id, "criar", "CalculoHonorarios", id);
  redirect(`/honorarios/${id}`);
}

export async function adicionarItem(calculoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await exigir("financeiro:ver");
  const e = await editavel(calculoId);
  if ("erro" in e) return { erro: e.erro };
  const tipo = texto(dados.get("tipo")) as TipoItemCalculo;
  if (!Object.values(TipoItemCalculo).includes(tipo)) return { erro: "Escolha o tipo do item." };
  const descricao = texto(dados.get("descricao")) || (tipo === "HORAS" ? "Horas técnicas" : "");
  if (!descricao) return { erro: "Descreva o item." };
  // Horas aceitam 1:30, 1h30 ou 1,5; os demais itens, número (km, unidades) com vírgula.
  const quantidade = tipo === "HORAS" ? (lerHoras(dados.get("quantidade")) ?? 0) / 60 : lerNumero(dados.get("quantidade"));
  if (!quantidade || quantidade <= 0) return { erro: tipo === "HORAS" ? "Informe as horas (ex.: 10, 1:30 ou 1,5)." : "Informe a quantidade." };
  const valorUnitario = lerNumero(dados.get("valorUnitario"));
  if (valorUnitario == null || valorUnitario < 0) return { erro: "Informe o valor unitário." };
  const ultimo = await db.itemCalculo.aggregate({ where: { calculoId }, _max: { ordem: true } });
  await db.itemCalculo.create({
    data: { calculoId, tipo, descricao, quantidade: Math.round(quantidade * 100) / 100, valorUnitario, ordem: (ultimo._max.ordem ?? 0) + 1 },
  });
  await registrar(usuario.id, "criar_item", "CalculoHonorarios", calculoId, { tipo, descricao });
  await revalidar(calculoId);
  return {};
}

export async function removerItem(itemId: string) {
  const usuario = await exigir("financeiro:ver");
  const item = await db.itemCalculo.findUniqueOrThrow({ where: { id: itemId } });
  const e = await editavel(item.calculoId);
  if ("erro" in e) throw new Error(e.erro);
  await db.itemCalculo.delete({ where: { id: itemId } });
  await registrar(usuario.id, "excluir_item", "CalculoHonorarios", item.calculoId, { descricao: item.descricao });
  await revalidar(item.calculoId);
}

/** Traz para o cálculo as horas faturáveis do timesheet da pasta vinculada que ainda não foram cobradas. */
export async function importarTimesheet(calculoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await exigir("financeiro:ver");
  const e = await editavel(calculoId);
  if ("erro" in e) return { erro: e.erro };
  const { processoId, consultivoId } = e.calculo;
  if (!processoId && !consultivoId) return { erro: "Vincule o cálculo a um processo ou caso consultivo para usar o timesheet." };
  const padrao = lerNumero(dados.get("valorHora"));
  const jaUsados = (await db.itemCalculo.findMany({ where: { apontamentoId: { not: null } }, select: { apontamentoId: true } })).map((i) => i.apontamentoId!);
  const horas = await db.apontamento.findMany({
    where: {
      OR: [...(processoId ? [{ processoId }] : []), ...(consultivoId ? [{ consultivoId }] : [])],
      faturavel: true,
      faturadoEm: null,
      calculoId: null,
      id: { notIn: jaUsados },
    },
    include: { usuario: { select: { nome: true } } },
    orderBy: { data: "asc" },
  });
  if (!horas.length) return { erro: "Não há horas faturáveis pendentes no timesheet desta pasta." };
  const semValor = horas.filter((h) => h.valorHora == null);
  if (semValor.length && padrao == null) return { erro: `${semValor.length} lançamento(s) sem valor da hora: informe o valor padrão.` };
  const ultimo = await db.itemCalculo.aggregate({ where: { calculoId }, _max: { ordem: true } });
  let ordem = ultimo._max.ordem ?? 0;
  await db.itemCalculo.createMany({
    data: horas.map((h) => ({
      calculoId,
      tipo: "HORAS" as const,
      descricao: `${formatarData(h.data)} · ${h.usuario.nome}: ${h.atividade}`,
      quantidade: Math.round((h.minutos / 60) * 100) / 100,
      valorUnitario: h.valorHora ?? padrao!,
      apontamentoId: h.id,
      ordem: ++ordem,
    })),
  });
  await registrar(usuario.id, "importar_timesheet", "CalculoHonorarios", calculoId, { lancamentos: horas.length });
  await revalidar(calculoId);
  return { ok: `${horas.length} lançamento(s) do timesheet importados.` };
}

export async function salvarCondicoes(calculoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await exigir("financeiro:ver");
  const e = await editavel(calculoId);
  if ("erro" in e) return { erro: e.erro };
  const titulo = texto(dados.get("titulo"));
  if (titulo.length < 3) return { erro: "Informe o título." };
  const parcelas = Number(dados.get("parcelas"));
  if (!Number.isInteger(parcelas) || parcelas < 1 || parcelas > 60) return { erro: "Parcelas: de 1 a 60." };
  const desconto = lerNumero(dados.get("desconto")) ?? 0;
  if (desconto < 0) return { erro: "Desconto inválido." };
  await db.calculoHonorarios.update({
    where: { id: calculoId },
    data: {
      titulo,
      parcelas,
      desconto,
      primeiroVencimento: lerData(dados.get("primeiroVencimento")),
      validade: lerData(dados.get("validade")),
      observacoes: texto(dados.get("observacoes")) || null,
    },
  });
  await registrar(usuario.id, "editar", "CalculoHonorarios", calculoId);
  await revalidar(calculoId);
  return { ok: "Condições salvas." };
}

export async function marcarEnviado(calculoId: string) {
  const usuario = await exigir("financeiro:ver");
  const e = await editavel(calculoId);
  if ("erro" in e) throw new Error(e.erro);
  await db.calculoHonorarios.update({ where: { id: calculoId }, data: { status: "ENVIADO" } });
  await registrar(usuario.id, "enviar", "CalculoHonorarios", calculoId);
  await revalidar(calculoId);
}

export async function recusar(calculoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await exigir("financeiro:ver");
  const e = await editavel(calculoId);
  if ("erro" in e) return { erro: e.erro };
  const motivo = texto(dados.get("motivo"));
  await db.calculoHonorarios.update({
    where: { id: calculoId },
    data: {
      status: "RECUSADO",
      observacoes: [e.calculo.observacoes, motivo && `Recusa (${formatarData(new Date(`${hojeSP()}T00:00:00Z`))}): ${motivo}`].filter(Boolean).join("\n") || null,
    },
  });
  await registrar(usuario.id, "recusar", "CalculoHonorarios", calculoId, { motivo });
  await revalidar(calculoId);
  return {};
}

/**
 * Registra a aprovação (data, quem aprovou, forma, quem registrou) e, se marcado, lança no financeiro:
 * os honorários em parcelas e os custos a reembolsar. As horas importadas do timesheet ficam faturadas.
 */
export async function aprovar(calculoId: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await exigir("financeiro:editar");
  const e = await editavel(calculoId);
  if ("erro" in e) return { erro: e.erro };
  const calculo = await db.calculoHonorarios.findUniqueOrThrow({
    where: { id: calculoId },
    include: { itens: true, consultivo: { select: { valorHora: true, horasEstimadas: true } } },
  });
  if (!calculo.itens.length) return { erro: "Inclua ao menos um item antes de aprovar." };
  const aprovadoEm = lerData(dados.get("aprovadoEm"));
  if (!aprovadoEm) return { erro: "Informe a data da aprovação." };
  const aprovadoPor = texto(dados.get("aprovadoPor"));
  if (!aprovadoPor) return { erro: "Informe quem aprovou (nome do cliente ou representante)." };
  const formaAprovacao = texto(dados.get("formaAprovacao")) || null;
  const parcelas = Number(dados.get("parcelas")) || calculo.parcelas;
  if (!Number.isInteger(parcelas) || parcelas < 1 || parcelas > 60) return { erro: "Parcelas: de 1 a 60." };
  const primeiro = lerData(dados.get("primeiroVencimento")) ?? calculo.primeiroVencimento ?? aprovadoEm;
  const lancar = dados.get("lancarFinanceiro") === "1";

  const t = totalizar(calculo.itens, calculo.desconto);
  const apontamentoIds = calculo.itens.map((i) => i.apontamentoId).filter((x): x is string => !!x);
  // Horas cobradas por outro caminho depois da importação não podem ser cobradas de novo.
  if (apontamentoIds.length) {
    const cobradas = await db.apontamento.count({ where: { id: { in: apontamentoIds }, OR: [{ faturadoEm: { not: null } }, { calculoId: { not: null } }] } });
    if (cobradas) return { erro: `${cobradas} lançamento(s) do timesheet já foram faturados por outro caminho. Remova esses itens antes de aprovar.` };
  }
  const vinculo = { clienteId: calculo.clienteId, processoId: calculo.processoId, consultivoId: calculo.consultivoId, calculoId };
  const lancamentos = lancar
    ? [
        ...(t.honorariosLiquidos > 0
          ? parcelar(t.honorariosLiquidos, parcelas, primeiro).map((p) => ({
              ...vinculo,
              tipo: "RECEITA" as const,
              subtipo: "Honorário",
              descricao: `Honorários aprovados: ${calculo.titulo}${parcelas > 1 ? ` (parcela ${p.numero} de ${parcelas})` : ""}`,
              valor: p.valor,
              vencimento: p.vencimento,
            }))
          : []),
        ...(t.custos > 0
          ? [{ ...vinculo, tipo: "RECEITA" as const, subtipo: "Reembolso de despesas", descricao: `Custos e despesas aprovados: ${calculo.titulo}`, valor: t.custos, vencimento: primeiro }]
          : []),
      ]
    : [];
  // Caso consultivo sem parâmetros de cobrança herda os do cálculo aprovado.
  const horasItens = calculo.itens.filter((i) => i.tipo === "HORAS");
  const taxaMedia = t.horas ? horasItens.reduce((s, i) => s + Number(i.quantidade) * Number(i.valorUnitario), 0) / t.horas : 0;

  await db.$transaction([
    db.calculoHonorarios.update({
      where: { id: calculoId },
      data: { status: "APROVADO", aprovadoEm, aprovadoPor, formaAprovacao, parcelas, primeiroVencimento: primeiro, registradoPorId: usuario.id, registradoEm: new Date() },
    }),
    ...lancamentos.map((l) => db.lancamento.create({ data: l })),
    db.apontamento.updateMany({ where: { id: { in: apontamentoIds } }, data: { faturadoEm: new Date(), calculoId } }),
    ...(calculo.consultivoId && calculo.consultivo && t.horas && (!calculo.consultivo.valorHora || !calculo.consultivo.horasEstimadas)
      ? [
          db.consultivo.update({
            where: { id: calculo.consultivoId },
            data: {
              ...(!calculo.consultivo.valorHora && { valorHora: Math.round(taxaMedia * 100) / 100 }),
              ...(!calculo.consultivo.horasEstimadas && { horasEstimadas: t.horas }),
            },
          }),
        ]
      : []),
  ]);
  await registrar(usuario.id, "aprovar", "CalculoHonorarios", calculoId, {
    aprovadoEm: aprovadoEm.toISOString().slice(0, 10),
    aprovadoPor,
    formaAprovacao,
    total: t.total,
    lancamentos: lancamentos.length,
  });
  await revalidar(calculoId);
  revalidatePath("/financeiro");
  return { ok: lancar ? `Aprovado. ${lancamentos.length} lançamento(s) a receber no financeiro.` : "Aprovação registrada." };
}
