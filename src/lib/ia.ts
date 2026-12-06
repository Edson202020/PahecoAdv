import type { ProvedorIA } from "@prisma/client";
import Anthropic from "@anthropic-ai/sdk";
import { MODELO_PADRAO, iaConfigurada, modeloAgentes, perguntarClaude, type RespostaIA } from "./claude";

// Vários sistemas de IA para os agentes: Claude (Anthropic), ChatGPT (OpenAI), Gemini (Google)
// e serviços com API no formato OpenAI. Cada conexão traz a sua chave (do advogado ou do escritório).

export const PROVEDORES: Record<ProvedorIA, { nome: string; urlPadrao: string; modeloObrigatorio: boolean; ajuda: string }> = {
  ANTHROPIC: { nome: "Claude (Anthropic)", urlPadrao: "https://api.anthropic.com", modeloObrigatorio: false, ajuda: `Chave em console.anthropic.com. Modelo padrão: ${MODELO_PADRAO}.` },
  OPENAI: { nome: "ChatGPT (OpenAI)", urlPadrao: "https://api.openai.com/v1", modeloObrigatorio: true, ajuda: "Chave em platform.openai.com. Informe o modelo conforme a lista da sua conta." },
  GEMINI: { nome: "Gemini (Google)", urlPadrao: "https://generativelanguage.googleapis.com/v1beta", modeloObrigatorio: true, ajuda: "Chave no Google AI Studio. Informe o modelo conforme a lista da sua conta." },
  COMPATIVEL: { nome: "Outro (API no formato OpenAI)", urlPadrao: "", modeloObrigatorio: true, ajuda: "Informe o endereço da API (até /v1), o modelo e a chave do serviço." },
  NOTEBOOKLM: {
    nome: "NotebookLM (Google)",
    urlPadrao: "https://notebooklm.google.com",
    modeloObrigatorio: false,
    ajuda:
      "O NotebookLM não tem API pública de consulta: o sistema guarda o link do caderno e prepara as instruções do agente (com seus padrões e os dados da pasta) para colar no chat do caderno. Não usa chave.",
  },
};

/** Provedores que respondem pela API dentro do sistema (o NotebookLM abre por link). */
export const temApi = (p: ProvedorIA) => p !== "NOTEBOOKLM";

/** Link de caderno do NotebookLM (pessoal ou empresarial). */
export const linkNotebookValido = (url: string) => {
  try {
    const u = new URL(url);
    return u.protocol === "https:" && /(^|\.)notebooklm\.(google|cloud\.google)\.com$/.test(u.hostname);
  } catch {
    return false;
  }
};

export type Conexao = { id: string; nome: string; provedor: ProvedorIA; modelo: string | null; urlBase: string | null; chave?: string };

/** Conexão virtual com a chave do servidor (ANTHROPIC_API_KEY), quando definida. */
export const CONEXAO_SERVIDOR = "servidor";
export const conexaoServidor = (): Conexao | null =>
  iaConfigurada() ? { id: CONEXAO_SERVIDOR, nome: "Claude do escritório (servidor)", provedor: "ANTHROPIC", modelo: modeloAgentes(), urlBase: null } : null;

export class ErroIA extends Error {}

const LIMITE_MS = 280_000;
const semBarra = (u: string) => u.replace(/\/+$/, "");

async function postJson(url: string, headers: Record<string, string>, corpo: unknown) {
  const r = await fetch(url, { method: "POST", headers: { "content-type": "application/json", ...headers }, body: JSON.stringify(corpo), signal: AbortSignal.timeout(LIMITE_MS) });
  if (!r.ok) {
    if (r.status === 401 || r.status === 403) throw new ErroIA("Chave recusada pelo serviço (confira a chave e as permissões).");
    if (r.status === 404) throw new ErroIA("Modelo ou endereço não encontrado no serviço (confira o nome do modelo).");
    if (r.status === 429) throw new ErroIA("Limite de uso ou créditos do serviço esgotados. Tente mais tarde.");
    if (r.status >= 500) throw new ErroIA("Serviço de IA indisponível no momento. Tente novamente.");
    throw new ErroIA(`O serviço recusou a consulta (${r.status}).`);
  }
  return r.json();
}

/** API no formato OpenAI (Chat Completions): ChatGPT e serviços compatíveis. */
async function perguntarOpenAI(c: Conexao, sistema: string, mensagem: string): Promise<RespostaIA> {
  const base = semBarra(c.urlBase || PROVEDORES.OPENAI.urlPadrao);
  const j = await postJson(`${base}/chat/completions`, { authorization: `Bearer ${c.chave}` }, {
    model: c.modelo,
    messages: [{ role: "system", content: sistema }, { role: "user", content: mensagem }],
  });
  const escolha = j?.choices?.[0];
  const texto = String(escolha?.message?.content ?? "").trim();
  const recusado = !texto || escolha?.finish_reason === "content_filter" || Boolean(escolha?.message?.refusal);
  return { texto: texto || "O sistema não respondeu a esta consulta.", modelo: j?.model ?? c.modelo ?? "", recusado };
}

/** Google Gemini (generateContent). */
async function perguntarGemini(c: Conexao, sistema: string, mensagem: string): Promise<RespostaIA> {
  const base = semBarra(c.urlBase || PROVEDORES.GEMINI.urlPadrao);
  const j = await postJson(`${base}/models/${encodeURIComponent(c.modelo ?? "")}:generateContent`, { "x-goog-api-key": c.chave ?? "" }, {
    systemInstruction: { parts: [{ text: sistema }] },
    contents: [{ role: "user", parts: [{ text: mensagem }] }],
  });
  const cand = j?.candidates?.[0];
  const texto = ((cand?.content?.parts ?? []) as { text?: string }[]).map((p) => p.text ?? "").join("").trim();
  const recusado = !texto || Boolean(j?.promptFeedback?.blockReason) || cand?.finishReason === "SAFETY";
  return { texto: texto || "O sistema não respondeu a esta consulta.", modelo: j?.modelVersion ?? c.modelo ?? "", recusado };
}

export async function perguntarIA(c: Conexao, sistema: string, mensagem: string): Promise<RespostaIA> {
  switch (c.provedor) {
    case "ANTHROPIC":
      return c.id === CONEXAO_SERVIDOR
        ? perguntarClaude(sistema, mensagem)
        : perguntarClaude(sistema, mensagem, { apiKey: c.chave, baseURL: c.urlBase, modelo: c.modelo });
    case "OPENAI":
    case "COMPATIVEL":
      return perguntarOpenAI(c, sistema, mensagem);
    case "GEMINI":
      return perguntarGemini(c, sistema, mensagem);
    case "NOTEBOOKLM":
      throw new ErroIA("O NotebookLM não responde pela API: use \"Preparar para o NotebookLM\" na pasta.");
  }
}

/** Mensagem legível, sem expor a chave. */
export function mensagemErroIA(e: unknown): string {
  if (e instanceof ErroIA) return e.message;
  if (e instanceof Anthropic.APIError) {
    if (e.status === 401) return "Chave da Anthropic recusada.";
    if (e.status === 404) return "Modelo não encontrado na conta da Anthropic.";
    if (e.status === 429) return "Limite de uso da Anthropic atingido. Tente mais tarde.";
    if ((e.status ?? 0) >= 500) return "Serviço da Anthropic indisponível no momento.";
    return `A Anthropic recusou a consulta (${e.status ?? "erro"}).`;
  }
  if (e instanceof Error && (e.name === "TimeoutError" || e.name === "AbortError")) return "O sistema de IA demorou demais para responder.";
  return "Falha ao consultar o sistema de IA.";
}
