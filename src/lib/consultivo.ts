import type { CobrancaConsultivo, StatusConsultivo } from "@prisma/client";

// Consultivo: casos e demandas sem processo judicial (pareceres, contratos, societário, holding...).

export const STATUS_CONSULTIVO: Record<StatusConsultivo, string> = {
  ABERTO: "Aberto",
  EM_ANDAMENTO: "Em andamento",
  AGUARDANDO_CLIENTE: "Aguardando o cliente",
  CONCLUIDO: "Concluído",
  CANCELADO: "Cancelado",
};

export const COBRANCAS: Record<CobrancaConsultivo, string> = {
  POR_HORA: "Por hora (timesheet)",
  VALOR_FIXO: "Valor fixo",
  MENSAL: "Partido mensal",
  PRO_BONO: "Pro bono",
};

export const TIPOS_SERVICO = [
  "Parecer",
  "Consulta",
  "Elaboração de contrato",
  "Revisão de contrato",
  "Negociação",
  "Due diligence",
  "Societário",
  "Holding empresarial",
  "Holding familiar",
  "Planejamento sucessório",
  "Planejamento tributário",
  "Compliance e LGPD",
  "Notificação extrajudicial",
  "Procedimento administrativo",
  "Inventário ou divórcio extrajudicial",
  "Outro",
];

export const TIPOS_DESPESA = [
  "Custas",
  "Taxas e emolumentos (cartório, junta comercial)",
  "Certidões",
  "Deslocamento",
  "Correios e entregas",
  "Cópias e autenticações",
  "Tradução",
  "Honorários de terceiros (perito, contador)",
  "Outra despesa",
];

/** Procedimento interno padrão de cada caso; o responsável pode acrescentar etapas. */
export const ETAPAS_PADRAO = [
  "Verificação de conflito de interesses",
  "Proposta de honorários aprovada ou contrato assinado",
  "Procuração ou termo de contratação, se necessário",
  "Documentos e informações recebidos do cliente",
  "Análise e elaboração",
  "Revisão pelo sócio",
  "Entrega ao cliente",
  "Faturamento das horas e despesas",
  "Arquivamento",
];

/** Lê horas trabalhadas: "1:30", "1h30", "1,5", "1.5", "90min" ou "2h". Devolve minutos ou null. */
export function lerHoras(valor: FormDataEntryValue | null | undefined): number | null {
  if (typeof valor !== "string") return null;
  const t = valor.trim().toLowerCase().replace(/\s+/g, "");
  if (!t) return null;
  let min: number;
  let m: RegExpMatchArray | null;
  if ((m = t.match(/^(\d{1,3})(?::|h)(\d{1,2})?(?:min|m)?$/))) {
    const mm = m[2] ? Number(m[2]) : 0;
    if (mm >= 60) return null;
    min = Number(m[1]) * 60 + mm;
  } else if ((m = t.match(/^(\d{1,4})(?:min|m)$/))) {
    min = Number(m[1]);
  } else if ((m = t.match(/^(\d{1,3})(?:[.,](\d{1,2}))?$/))) {
    min = Math.round(Number(`${m[1]}.${m[2] ?? 0}`) * 60);
  } else return null;
  return min > 0 && min <= 24 * 60 ? min : null;
}

/** 90 → "1h30"; 45 → "0h45". */
export const formatarHoras = (minutos: number) => `${Math.floor(minutos / 60)}h${String(minutos % 60).padStart(2, "0")}`;

type Apont = { minutos: number; faturavel: boolean; valorHora: { toString(): string } | null; faturadoEm: Date | null };

/** Totais do timesheet: horas lançadas, faturáveis, valor a faturar (ainda não faturado). */
export function resumirTimesheet(apontamentos: Apont[]) {
  let total = 0, faturavel = 0, aFaturarMin = 0, aFaturarValor = 0;
  for (const a of apontamentos) {
    total += a.minutos;
    if (!a.faturavel) continue;
    faturavel += a.minutos;
    if (a.faturadoEm) continue;
    aFaturarMin += a.minutos;
    aFaturarValor += (a.minutos / 60) * Number(a.valorHora?.toString() ?? 0);
  }
  return { total, faturavel, aFaturarMin, aFaturarValor: Math.round(aFaturarValor * 100) / 100 };
}
