"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { usuarioAtual } from "@/lib/auth";
import { pode, podeEditarProcesso } from "@/lib/permissoes";
import { registrar } from "@/lib/auditoria";
import { TAREFAS_IA, agentePorId, filtrarAgentes, promptAgente } from "@/lib/agentes";
import { PROVEDORES, linkNotebookValido } from "@/lib/ia";
import { carregarConexoes, contextoConsultivo, contextoProcesso, executarConsulta, padroesDe } from "@/lib/agentes-servidor";
import type { EstadoForm } from "@/components/Formulario";

export type Pasta = "processo" | "consultivo";

const caminho = (tipo: Pasta, id: string) => (tipo === "processo" ? `/processos/${id}` : `/consultivo/${id}`);

async function carregar(tipo: Pasta, id: string) {
  return tipo === "processo"
    ? db.processo.findUnique({ where: { id }, select: { id: true, responsavelId: true, agentes: true } })
    : db.consultivo.findUnique({ where: { id }, select: { id: true, responsavelId: true, agentes: true } });
}

/** Grava o núcleo de agentes da pasta (caixas de seleção). */
export async function salvarNucleo(tipo: Pasta, id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await usuarioAtual();
  const pasta = await carregar(tipo, id);
  if (!pasta) return { erro: "Pasta não encontrada." };
  if (!podeEditarProcesso(usuario.perfil, usuario.id, pasta.responsavelId)) {
    return { erro: "Só o responsável pela pasta ou um sócio pode alterar o núcleo." };
  }
  const agentes = filtrarAgentes(dados.getAll("agentes").map(String));
  if (tipo === "processo") await db.processo.update({ where: { id }, data: { agentes } });
  else await db.consultivo.update({ where: { id }, data: { agentes } });
  await registrar(usuario.id, "nucleo_agentes", tipo === "processo" ? "Processo" : "Consultivo", id, { agentes });
  revalidatePath(caminho(tipo, id));
  revalidatePath("/agentes");
  return { ok: agentes.length ? `Núcleo salvo com ${agentes.length} agente(s).` : "Núcleo esvaziado." };
}

/** Consulta um agente do núcleo ou reúne todos os agentes escolhidos. */
export async function consultarNucleo(tipo: Pasta, id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await usuarioAtual();
  if (!pode(usuario.perfil, "agentes:consultar")) return { erro: "Seu perfil não consulta os agentes." };
  const pasta = await carregar(tipo, id);
  if (!pasta) return { erro: "Pasta não encontrada." };

  const reuniao = dados.get("modo") === "reuniao";
  const tarefa = String(dados.get("tarefa") ?? "");
  if (!TAREFAS_IA.includes(tarefa)) return { erro: "Escolha a tarefa." };
  const pergunta = String(dados.get("pergunta") ?? "").trim();
  if (pergunta.length < 10) return { erro: "Descreva o pedido com um pouco mais de detalhe." };
  if (pergunta.length > 20000) return { erro: "Pedido longo demais (máximo de 20 mil caracteres)." };

  let agentes: string[];
  if (reuniao) {
    agentes = filtrarAgentes(dados.getAll("participantes").map(String)).filter((a) => pasta.agentes.includes(a));
    if (agentes.length < 2) return { erro: "Para a reunião, marque ao menos dois agentes do núcleo." };
  } else {
    const a = String(dados.get("agente") ?? "");
    if (!agentePorId(a)) return { erro: "Escolha o agente." };
    agentes = [a];
  }

  const conexoes = await carregarConexoes(dados.getAll("sistemas").map(String), usuario.id);
  if (!conexoes.length) return { erro: "Escolha ao menos um sistema de IA (cadastre em Agentes especialistas > Sistemas de IA)." };
  if (conexoes.length > 3) return { erro: "Escolha no máximo três sistemas de IA por consulta." };
  if (conexoes.length * agentes.length > 12) return { erro: "Consulta grande demais: reduza os agentes ou os sistemas (máximo de 12 respostas)." };

  const incluiuDados = dados.get("incluirDados") === "1";
  const contexto = incluiuDados ? await (tipo === "processo" ? contextoProcesso(id) : contextoConsultivo(id)) : "";
  const r = await executarConsulta({ agentes, conexoes, usuarioId: usuario.id, tarefa, pergunta, contexto, reuniao });

  const c = await db.consultaIA.create({
    data: {
      processoId: tipo === "processo" ? id : null,
      consultivoId: tipo === "consultivo" ? id : null,
      usuarioId: usuario.id,
      modo: reuniao ? "reuniao" : "individual",
      tarefa,
      pergunta,
      agentes,
      pareceres: r.pareceres,
      sintese: r.sintese,
      modelo: r.modelo,
      incluiuDados,
      sistemas: conexoes.map((c) => c.nome),
      erro: r.erro,
    },
  });
  await registrar(usuario.id, "consultar_agentes", "ConsultaIA", c.id, { tipo, pasta: id, agentes, incluiuDados, sistemas: conexoes.map((c) => c.provedor) });
  revalidatePath(caminho(tipo, id));
  if (r.erro && !r.pareceres.some((p) => p.texto && !p.erro)) return { erro: r.erro };
  return { ok: reuniao ? "Reunião concluída. Veja a síntese e os pareceres abaixo." : "Parecer recebido. Veja abaixo." };
}

export async function excluirConsulta(consultaId: string) {
  const usuario = await usuarioAtual();
  const c = await db.consultaIA.findUnique({ where: { id: consultaId } });
  if (!c) return;
  if (c.usuarioId !== usuario.id && !pode(usuario.perfil, "processos:editar_todos")) return;
  await db.consultaIA.delete({ where: { id: consultaId } });
  await registrar(usuario.id, "excluir", "ConsultaIA", consultaId, {});
  revalidatePath(c.processoId ? `/processos/${c.processoId}` : `/consultivo/${c.consultivoId}`);
}

/** Link do caderno do NotebookLM que reúne os documentos desta pasta. */
export async function salvarNotebookPasta(tipo: Pasta, id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await usuarioAtual();
  const pasta = await carregar(tipo, id);
  if (!pasta) return { erro: "Pasta não encontrada." };
  if (!podeEditarProcesso(usuario.perfil, usuario.id, pasta.responsavelId)) return { erro: "Só o responsável pela pasta ou um sócio altera o caderno." };
  const url = String(dados.get("notebookUrl") ?? "").trim();
  if (url && !linkNotebookValido(url)) return { erro: "Informe o link do caderno (https://notebooklm.google.com/notebook/...)." };
  const notebookUrl = url || null;
  if (tipo === "processo") await db.processo.update({ where: { id }, data: { notebookUrl } });
  else await db.consultivo.update({ where: { id }, data: { notebookUrl } });
  await registrar(usuario.id, "notebooklm_pasta", tipo === "processo" ? "Processo" : "Consultivo", id, { definido: Boolean(notebookUrl) });
  revalidatePath(caminho(tipo, id));
  return { ok: notebookUrl ? "Caderno vinculado à pasta." : "Caderno desvinculado." };
}

export type EstadoNotebook = { erro?: string; texto?: string; url?: string };

/**
 * O NotebookLM não tem API de consulta: monta as instruções do agente (regras fixas, padrões do
 * escritório e do advogado, dados da pasta e pedido) para colar no chat do caderno.
 */
export async function prepararNotebook(tipo: Pasta, id: string, _: EstadoNotebook, dados: FormData): Promise<EstadoNotebook> {
  const usuario = await usuarioAtual();
  if (!pode(usuario.perfil, "agentes:consultar")) return { erro: "Seu perfil não consulta os agentes." };
  const pasta = tipo === "processo"
    ? await db.processo.findUnique({ where: { id }, select: { agentes: true, notebookUrl: true } })
    : await db.consultivo.findUnique({ where: { id }, select: { agentes: true, notebookUrl: true } });
  if (!pasta) return { erro: "Pasta não encontrada." };
  const a = agentePorId(String(dados.get("agente") ?? ""));
  if (!a) return { erro: "Escolha o agente." };
  const tarefa = String(dados.get("tarefa") ?? "");
  if (!TAREFAS_IA.includes(tarefa)) return { erro: "Escolha a tarefa." };
  const pergunta = String(dados.get("pergunta") ?? "").trim();
  if (pergunta.length < 10) return { erro: "Descreva o pedido com um pouco mais de detalhe." };
  const incluirDados = dados.get("incluirDados") === "1";
  const contexto = incluirDados ? await (tipo === "processo" ? contextoProcesso(id) : contextoConsultivo(id)) : "";
  const instrucoes = promptAgente(a, tarefa, pasta.agentes.length > 1 ? pasta.agentes : undefined, await padroesDe(usuario.id, a.id));
  const texto =
    `${instrucoes}\n\nUSO DAS FONTES DO CADERNO\nBaseie os fatos nas fontes carregadas neste caderno e indique de qual fonte vem cada fato. ` +
    `Se uma informação não estiver nas fontes, escreva [PENDENTE: ...].\n\n` +
    (contexto ? `<dados_da_pasta>\n${contexto}</dados_da_pasta>\n\n` : "") +
    `<pedido_do_advogado>\n${pergunta}\n</pedido_do_advogado>`;
  const conexao = await db.conexaoIA.findFirst({
    where: { provedor: "NOTEBOOKLM", ativo: true, OR: [{ usuarioId: usuario.id }, { usuarioId: null }] },
    orderBy: { usuarioId: { sort: "asc", nulls: "last" } },
  });
  await registrar(usuario.id, "preparar_notebooklm", tipo === "processo" ? "Processo" : "Consultivo", id, { agente: a.id, incluirDados });
  return { texto, url: pasta.notebookUrl ?? conexao?.urlBase ?? PROVEDORES.NOTEBOOKLM.urlPadrao };
}
