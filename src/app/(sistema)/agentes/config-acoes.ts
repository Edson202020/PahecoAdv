"use server";

import { revalidatePath } from "next/cache";
import { ProvedorIA } from "@prisma/client";
import { db } from "@/lib/db";
import { usuarioAtual } from "@/lib/auth";
import { pode } from "@/lib/permissoes";
import { registrar } from "@/lib/auditoria";
import { cifrar, decifrar, finalDaChave } from "@/lib/cripto";
import { PROVEDORES, linkNotebookValido, mensagemErroIA, perguntarIA } from "@/lib/ia";
import { VERSAO_TERMO } from "@/lib/modulos";
import { TODOS_AGENTES, agentePorId } from "@/lib/agentes";
import type { EstadoForm } from "@/components/Formulario";

const texto = (v: FormDataEntryValue | null) => (typeof v === "string" ? v.trim() : "");

async function exigirConsulta() {
  const usuario = await usuarioAtual();
  if (!pode(usuario.perfil, "agentes:consultar")) throw new Error("Sem permissão.");
  return usuario;
}

/** Escopo "escritorio" só para o sócio (gestão de usuários); "pessoal" para quem consulta os agentes. */
async function dono(escopo: string) {
  const usuario = await exigirConsulta();
  if (escopo === "escritorio") {
    if (!pode(usuario.perfil, "usuarios:gerenciar")) return { usuario, erro: "Só o sócio administra o que vale para o escritório." } as const;
    return { usuario, usuarioId: null } as const;
  }
  return { usuario, usuarioId: usuario.id } as const;
}

async function podeMexer(conexaoId: string) {
  const usuario = await exigirConsulta();
  const c = await db.conexaoIA.findUnique({ where: { id: conexaoId } });
  if (!c) return null;
  const ok = c.usuarioId ? c.usuarioId === usuario.id : pode(usuario.perfil, "usuarios:gerenciar");
  return ok ? { usuario, c } : null;
}

const revalidar = () => {
  revalidatePath("/agentes");
  revalidatePath("/agentes/sistemas");
};

export async function salvarConexao(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const d = await dono(texto(dados.get("escopo")));
  if ("erro" in d) return { erro: d.erro };
  const provedor = texto(dados.get("provedor")) as ProvedorIA;
  if (!Object.values(ProvedorIA).includes(provedor)) return { erro: "Escolha o sistema de IA." };
  const nome = texto(dados.get("nome")) || PROVEDORES[provedor].nome;
  const modelo = texto(dados.get("modelo")) || null;
  const urlBase = texto(dados.get("urlBase")) || null;
  const chave = texto(dados.get("chave"));
  if (dados.get("termo") !== "1") return { erro: "Para conectar, leia e aceite o termo de responsabilidade." };
  const notebook = provedor === "NOTEBOOKLM";
  if (notebook) {
    const link = urlBase || PROVEDORES.NOTEBOOKLM.urlPadrao;
    if (!linkNotebookValido(link)) return { erro: "Informe o link do NotebookLM (https://notebooklm.google.com/...)." };
    const c = await db.conexaoIA.create({
      data: { nome, provedor, urlBase: link, usuarioId: d.usuarioId, padrao: false, criadoPorId: d.usuario.id, termoAceitoEm: new Date() },
    });
    await registrar(d.usuario.id, "criar", "ConexaoIA", c.id, { provedor, escopo: d.usuarioId ? "pessoal" : "escritorio", termo: VERSAO_TERMO });
    revalidar();
    return { ok: `NotebookLM "${nome}" vinculado. Nas pastas, use "Preparar para o NotebookLM".` };
  }
  if (PROVEDORES[provedor].modeloObrigatorio && !modelo) return { erro: "Informe o modelo." };
  if (provedor === "COMPATIVEL" && !urlBase) return { erro: "Informe o endereço da API." };
  if (urlBase && !/^https:\/\//.test(urlBase) && !/^http:\/\/(localhost|127\.0\.0\.1)(:\d+)?\//.test(urlBase + "/")) {
    return { erro: "O endereço da API deve começar com https://." };
  }
  if (chave.length < 8) return { erro: "Informe a chave de API." };
  const padrao = dados.get("padrao") === "1";
  if (padrao) await db.conexaoIA.updateMany({ where: { usuarioId: d.usuarioId }, data: { padrao: false } });
  const c = await db.conexaoIA.create({
    data: { nome, provedor, modelo, urlBase, chaveCifrada: cifrar(chave), chaveFinal: finalDaChave(chave), usuarioId: d.usuarioId, padrao, criadoPorId: d.usuario.id, termoAceitoEm: new Date() },
  });
  await registrar(d.usuario.id, "criar", "ConexaoIA", c.id, { provedor, escopo: d.usuarioId ? "pessoal" : "escritorio", termo: VERSAO_TERMO });
  revalidar();
  return { ok: `Conexão "${nome}" cadastrada. Use "Testar" para conferir.` };
}

export async function testarConexao(conexaoId: string): Promise<EstadoForm> {
  const m = await podeMexer(conexaoId);
  if (!m) return { erro: "Conexão não encontrada." };
  if (m.c.provedor === "NOTEBOOKLM" || !m.c.chaveCifrada) {
    return { ok: "O NotebookLM não tem API de consulta: o link abre o caderno, e as pastas preparam as instruções para colar nele." };
  }
  const chaveCifrada = m.c.chaveCifrada;
  try {
    const r = await perguntarIA(
      { id: m.c.id, nome: m.c.nome, provedor: m.c.provedor, modelo: m.c.modelo, urlBase: m.c.urlBase, chave: decifrar(chaveCifrada) },
      "Responda apenas com a palavra OK.",
      "Teste de conexão.",
    );
    return { ok: `Conexão funcionando${r.modelo ? ` (${r.modelo})` : ""}.` };
  } catch (e) {
    return { erro: mensagemErroIA(e) };
  }
}

export async function alternarConexao(conexaoId: string) {
  const m = await podeMexer(conexaoId);
  if (!m) return;
  await db.conexaoIA.update({ where: { id: conexaoId }, data: { ativo: !m.c.ativo } });
  await registrar(m.usuario.id, m.c.ativo ? "desativar" : "ativar", "ConexaoIA", conexaoId, {});
  revalidar();
}

export async function tornarPadrao(conexaoId: string) {
  const m = await podeMexer(conexaoId);
  if (!m || m.c.provedor === "NOTEBOOKLM") return;
  await db.$transaction([
    db.conexaoIA.updateMany({ where: { usuarioId: m.c.usuarioId }, data: { padrao: false } }),
    db.conexaoIA.update({ where: { id: conexaoId }, data: { padrao: true, ativo: true } }),
  ]);
  revalidar();
}

export async function excluirConexao(conexaoId: string) {
  const m = await podeMexer(conexaoId);
  if (!m) return;
  await db.conexaoIA.delete({ where: { id: conexaoId } });
  await registrar(m.usuario.id, "excluir", "ConexaoIA", conexaoId, { provedor: m.c.provedor });
  revalidar();
}

/** Grava (ou apaga, se vazio) o padrão de redação de um agente, do escritório ou do advogado. */
export async function salvarPadrao(agente: string, escopo: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  if (agente !== TODOS_AGENTES && !agentePorId(agente)) return { erro: "Agente desconhecido." };
  const d = await dono(escopo);
  if ("erro" in d) return { erro: d.erro };
  const instrucoes = texto(dados.get("instrucoes"));
  if (instrucoes.length > 8000) return { erro: "Padrão longo demais (máximo de 8 mil caracteres)." };
  const atual = await db.padraoAgente.findFirst({ where: { agente, usuarioId: d.usuarioId } });
  if (!instrucoes) {
    if (atual) await db.padraoAgente.delete({ where: { id: atual.id } });
  } else if (atual) {
    await db.padraoAgente.update({ where: { id: atual.id }, data: { instrucoes } });
  } else {
    await db.padraoAgente.create({ data: { agente, usuarioId: d.usuarioId, instrucoes } });
  }
  await registrar(d.usuario.id, instrucoes ? "salvar" : "excluir", "PadraoAgente", agente, { escopo: d.usuarioId ? "pessoal" : "escritorio" });
  revalidar();
  return { ok: instrucoes ? "Padrão salvo. Vale para as próximas consultas." : "Padrão removido." };
}
