"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { exigir } from "@/lib/auth";
import { registrar } from "@/lib/auditoria";
import { formatarDataHora, lerData, lerDataHora } from "@/lib/formatos";
import { processarMidia } from "@/lib/whatsapp-midia";
import type { EstadoForm } from "@/components/Formulario";

const TIPOS = { PRAZO: "Prazo", TAREFA: "Providência", LEMBRETE: "Lembrete", REUNIAO: "Reunião" } as const;
type Tipo = keyof typeof TIPOS;

function revalidar(mensagem: { clienteId: string | null }) {
  revalidatePath("/secretaria");
  revalidatePath("/agenda");
  if (mensagem.clienteId) revalidatePath(`/clientes/${mensagem.clienteId}`);
}

/**
 * Agenda prazo, providência, lembrete ou reunião a partir da mensagem: na agenda do responsável e,
 * se marcado, também na de cada sócio administrador ativo. A mensagem fica como triada.
 */
export async function agendarDaMensagem(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await exigir("secretaria:usar");
  const mensagem = await db.mensagemWhatsapp.findUnique({ where: { id }, omit: { midiaDados: true } });
  if (!mensagem) return { erro: "Mensagem não encontrada." };
  const tipo = String(dados.get("tipo")) as Tipo;
  if (!(tipo in TIPOS)) return { erro: "Escolha o tipo." };
  const titulo = String(dados.get("titulo") ?? "").trim();
  if (!titulo) return { erro: "Informe o título." };
  const responsavelId = String(dados.get("responsavelId") ?? "");
  if (!responsavelId) return { erro: "Escolha o responsável." };
  const dia = String(dados.get("data") ?? "");
  const hora = String(dados.get("hora") ?? "") || "09:00";
  // Prazo é guardado como dia (meia-noite UTC), como os demais prazos; o resto, com hora de Brasília.
  const inicio = tipo === "PRAZO" ? lerData(dia) : lerDataHora(`${dia}T${hora}`);
  if (!inicio) return { erro: "Informe a data." };
  const processoId = String(dados.get("processoId") ?? "") || null;
  const observacao = String(dados.get("descricao") ?? "").trim();
  const descricao = [
    observacao,
    `Origem: WhatsApp de ${mensagem.nomeContato ?? mensagem.telefone} em ${formatarDataHora(mensagem.recebidaEm)}:`,
    `"${mensagem.texto}"`,
    mensagem.transcricao && `Degravação automática do áudio (conferir com o original): "${mensagem.transcricao}"`,
  ].filter(Boolean).join("\n");

  const socios = dados.get("incluirSocio")
    ? await db.usuario.findMany({ where: { perfil: "SOCIO", ativo: true }, select: { id: true } })
    : [];
  const pessoas = [...new Set([responsavelId, ...socios.map((s) => s.id)])];
  const comum = { tipo, titulo, descricao, inicio, processoId, mensagemId: mensagem.id };
  for (const pessoa of pessoas) {
    const c = await db.compromisso.create({ data: { ...comum, responsavelId: pessoa } });
    await registrar(usuario.id, "criar_pelo_whatsapp", "Compromisso", c.id, { mensagem: mensagem.id });
  }
  await db.mensagemWhatsapp.update({
    where: { id },
    data: { status: "TRIADA", triadaPorId: usuario.id, ...(processoId && { processoId }) },
  });
  revalidar(mensagem);
  return { ok: `${TIPOS[tipo]} agendado para ${pessoas.length} pessoa(s).` };
}

/** Liga a mensagem (e as outras do mesmo telefone ainda sem pasta) a um cliente. */
export async function vincularMensagem(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await exigir("secretaria:usar");
  const clienteId = String(dados.get("clienteId") ?? "");
  if (!clienteId) return { erro: "Escolha o cliente." };
  const mensagem = await db.mensagemWhatsapp.findUnique({ where: { id }, omit: { midiaDados: true } });
  if (!mensagem) return { erro: "Mensagem não encontrada." };
  const r = await db.mensagemWhatsapp.updateMany({
    where: { OR: [{ id }, { telefone: mensagem.telefone, clienteId: null }] },
    data: { clienteId },
  });
  const cliente = await db.cliente.findUnique({ where: { id: clienteId }, select: { telefone: true } });
  if (cliente && !cliente.telefone) {
    await db.cliente.update({ where: { id: clienteId }, data: { telefone: mensagem.telefone } });
  }
  await registrar(usuario.id, "vincular_whatsapp", "MensagemWhatsapp", id, { clienteId, mensagens: r.count });
  revalidar({ clienteId });
  return { ok: `${r.count} mensagem(ns) arquivada(s) na pasta do cliente.` };
}

/** Número desconhecido: abre um atendimento (CRM) com o contato e a primeira mensagem. */
export async function criarAtendimentoDaMensagem(id: string) {
  const usuario = await exigir("secretaria:usar");
  const mensagem = await db.mensagemWhatsapp.findUnique({ where: { id }, omit: { midiaDados: true } });
  if (!mensagem || mensagem.atendimentoId) return;
  const a = await db.atendimento.create({
    data: {
      nomeContato: mensagem.nomeContato ?? `WhatsApp ${mensagem.telefone}`,
      telefone: mensagem.telefone,
      origem: "WhatsApp",
      data: mensagem.recebidaEm,
      assunto: mensagem.texto.slice(0, 80),
      relato: [mensagem.texto, mensagem.transcricao && `Degravação do áudio: ${mensagem.transcricao}`].filter(Boolean).join("\n"),
      usuarioId: usuario.id,
    },
  });
  await db.mensagemWhatsapp.updateMany({ where: { telefone: mensagem.telefone, atendimentoId: null }, data: { atendimentoId: a.id } });
  await registrar(usuario.id, "criar_pelo_whatsapp", "Atendimento", a.id);
  revalidatePath("/secretaria");
  revalidatePath("/atendimentos");
}

export async function alterarStatusMensagem(id: string, status: "TRIADA" | "ARQUIVADA" | "NOVA") {
  const usuario = await exigir("secretaria:usar");
  const m = await db.mensagemWhatsapp.update({
    where: { id },
    data: { status, triadaPorId: status === "NOVA" ? null : usuario.id },
    select: { clienteId: true },
  });
  await registrar(usuario.id, `mensagem_${status.toLowerCase()}`, "MensagemWhatsapp", id);
  revalidar(m);
}

/** Baixa de novo o arquivo e refaz a degravação (por exemplo, depois de configurar as chaves). */
export async function degravarNovamente(id: string) {
  const usuario = await exigir("secretaria:usar");
  const m = await db.mensagemWhatsapp.update({
    where: { id },
    data: { transcricaoStatus: "PENDENTE", transcricaoErro: null },
    select: { clienteId: true },
  });
  await processarMidia(id);
  await registrar(usuario.id, "degravar_audio", "MensagemWhatsapp", id);
  revalidar(m);
}
