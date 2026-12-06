import type { StatusCalculo, TipoItemCalculo } from "@prisma/client";

// Cálculo de honorários: horas, honorário fixo e custos (deslocamento, administrativos, despesas).

export const TIPOS_ITEM: Record<TipoItemCalculo, string> = {
  HORAS: "Horas técnicas",
  HONORARIO_FIXO: "Honorário fixo",
  DESLOCAMENTO: "Deslocamento",
  CUSTO_ADMINISTRATIVO: "Custo administrativo",
  DESPESA: "Despesa diversa",
};

export const STATUS_CALCULO: Record<StatusCalculo, string> = {
  RASCUNHO: "Rascunho",
  ENVIADO: "Enviado ao cliente",
  APROVADO: "Aprovado",
  RECUSADO: "Recusado",
};

export const FORMAS_APROVACAO = ["E-mail", "WhatsApp", "Contrato assinado", "Assinatura eletrônica", "Reunião presencial", "Telefone"];

/** Honorários (horas e fixo) e custos (os demais) somam separados: no financeiro viram lançamentos distintos. */
export const ehHonorario = (tipo: TipoItemCalculo) => tipo === "HORAS" || tipo === "HONORARIO_FIXO";

type Num = number | string | { toString(): string };
type Item = { tipo: TipoItemCalculo; quantidade: Num; valorUnitario: Num };

const centavos = (v: number) => Math.round(v * 100) / 100;
export const subtotal = (i: Item) => centavos(Number(i.quantidade.toString()) * Number(i.valorUnitario.toString()));

/** Totais do cálculo. O desconto incide sobre os honorários, nunca sobre os custos a reembolsar. */
export function totalizar(itens: Item[], desconto: Num = 0) {
  let honorarios = 0, custos = 0, horas = 0;
  for (const i of itens) {
    const v = subtotal(i);
    if (ehHonorario(i.tipo)) honorarios += v;
    else custos += v;
    if (i.tipo === "HORAS") horas += Number(i.quantidade.toString());
  }
  const d = Math.min(Math.max(Number(desconto.toString()) || 0, 0), honorarios);
  const honorariosLiquidos = centavos(honorarios - d);
  return {
    horas: centavos(horas),
    honorarios: centavos(honorarios),
    desconto: centavos(d),
    honorariosLiquidos,
    custos: centavos(custos),
    total: centavos(honorariosLiquidos + custos),
  };
}

/** Mesmo dia nos meses seguintes; se o mês for mais curto, o último dia dele (31/01 → 28/02). */
export function somarMeses(base: Date, meses: number): Date {
  const a = base.getUTCFullYear(), m = base.getUTCMonth() + meses, d = base.getUTCDate();
  const ultimo = new Date(Date.UTC(a, m + 1, 0)).getUTCDate();
  return new Date(Date.UTC(a, m, Math.min(d, ultimo)));
}

/** Divide o valor em parcelas mensais; a diferença de centavos vai para a primeira. */
export function parcelar(valor: number, quantidade: number, primeiro: Date) {
  const n = Math.max(1, Math.floor(quantidade));
  const base = Math.floor((valor * 100) / n) / 100;
  const resto = centavos(valor - base * n);
  return Array.from({ length: n }, (_, i) => ({
    numero: i + 1,
    valor: centavos(i === 0 ? base + resto : base),
    vencimento: somarMeses(primeiro, i),
  }));
}

/** Horas decimais para exibição: 1.5 → "1h30". */
export function horasDecimais(h: Num) {
  const min = Math.round(Number(h.toString()) * 60);
  return `${Math.floor(min / 60)}h${String(min % 60).padStart(2, "0")}`;
}
