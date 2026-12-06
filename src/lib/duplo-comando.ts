/** Duplo comando: confirmação reforçada antes de excluir publicações, processos e casos do consultivo. */

export const ALVOS_DUPLO_COMANDO = {
  publicacoes: "Publicações",
  processos: "Processos",
  casos: "Casos e projetos do consultivo",
} as const;
export type AlvoDuploComando = keyof typeof ALVOS_DUPLO_COMANDO;
export const PADRAO_DUPLO_COMANDO: AlvoDuploComando[] = ["publicacoes", "processos", "casos"];
export const PALAVRA_CONFIRMACAO = "EXCLUIR";

export function normalizarDuploComando(valores: unknown[]): AlvoDuploComando[] {
  return PADRAO_DUPLO_COMANDO.filter((a) => valores.includes(a));
}

/** Sem configuração salva, o duplo comando vale para tudo. */
export const exigeDuploComando = (config: { duploComando: string[] } | null, alvo: AlvoDuploComando) =>
  config ? config.duploComando.includes(alvo) : true;

/** Confere a confirmação enviada pelo formulário. Devolve a mensagem de erro, ou null se está tudo certo. */
export function conferirDuploComando(dados: FormData, exige: boolean): string | null {
  if (!exige) return dados.get("confirmado") === "1" ? null : "Confirme a exclusão.";
  if (dados.get("ciente") !== "1") return "Marque a caixa declarando que está ciente das consequências da exclusão.";
  const palavra = String(dados.get("confirmacao") ?? "").trim().toUpperCase();
  if (palavra !== PALAVRA_CONFIRMACAO) return `Para confirmar, digite ${PALAVRA_CONFIRMACAO} no campo de confirmação.`;
  return null;
}
