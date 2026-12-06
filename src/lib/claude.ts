import Anthropic from "@anthropic-ai/sdk";

// Chamada à API da Anthropic usada pelos agentes especialistas.
// A chave fica só no servidor (ANTHROPIC_API_KEY); nunca vai ao navegador.

export const MODELO_PADRAO = "claude-opus-5-5";
export const modeloAgentes = () => process.env.AGENTES_MODELO?.trim() || MODELO_PADRAO;
export const iaConfigurada = () => Boolean(process.env.ANTHROPIC_API_KEY?.trim());

export type RespostaIA = { texto: string; modelo: string; recusado: boolean };

let cliente: Anthropic | null = null;
const obterCliente = (o?: OpcoesClaude) =>
  o?.apiKey ? new Anthropic({ apiKey: o.apiKey, ...(o.baseURL ? { baseURL: o.baseURL } : {}) }) : (cliente ??= new Anthropic());

/** Sem opções, usa a chave do servidor (ANTHROPIC_API_KEY); com apiKey, a conexão cadastrada no sistema. */
export type OpcoesClaude = { apiKey?: string; baseURL?: string | null; modelo?: string | null };

/**
 * Uma chamada ao modelo. Streaming evita tempo limite em respostas longas;
 * se o modelo recusar, o próprio servidor tenta os modelos de reserva ("fallbacks").
 */
export async function perguntarClaude(sistema: string, mensagem: string, opcoes?: OpcoesClaude, maxTokens = 16000): Promise<RespostaIA> {
  const modelo = opcoes?.modelo?.trim() || modeloAgentes();
  const resp = await obterCliente(opcoes)
    .beta.messages.stream({
      betas: ["server-side-fallback-2026-07-01"],
      fallbacks: "default",
      model: modelo,
      max_tokens: maxTokens,
      output_config: { effort: "high" },
      system: sistema,
      messages: [{ role: "user", content: mensagem }],
    })
    .finalMessage();

  const texto = resp.content
    .flatMap((b) => (b.type === "text" ? [b.text] : []))
    .join("\n")
    .trim();
  const recusado = resp.stop_reason === "refusal";
  return {
    texto: recusado && !texto ? "O modelo não respondeu a esta consulta. Reformule a pergunta ou consulte outro agente." : texto,
    modelo: resp.model ?? modelo,
    recusado,
  };
}

/** Mensagem de erro legível, sem expor a chave nem detalhes internos. */
export function erroIA(e: unknown): string {
  if (e instanceof Anthropic.APIError) {
    if (e.status === 401) return "Chave da API da Anthropic inválida (ANTHROPIC_API_KEY).";
    if (e.status === 429) return "Limite de uso da API atingido. Tente novamente em alguns minutos.";
    if (e.status === 529 || (e.status ?? 0) >= 500) return "Serviço da Anthropic indisponível no momento. Tente novamente.";
    return `A API recusou a consulta (${e.status ?? "erro"}).`;
  }
  return "Falha ao consultar o agente. Tente novamente.";
}
