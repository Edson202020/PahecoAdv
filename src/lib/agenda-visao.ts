/** Cálculo dos períodos das visões da agenda (dia, semana, mês). Datas em "AAAA-MM-DD". */

export type Visao = "dia" | "semana" | "mes";
export type Formato = "lista" | "calendario";

export const VISOES: Record<Visao, string> = { dia: "Diária", semana: "Semanal", mes: "Mensal" };
export const FORMATOS: Record<Formato, string> = { lista: "Lista", calendario: "Calendário" };
export const DIAS_SEMANA = ["Seg", "Ter", "Qua", "Qui", "Sex", "Sáb", "Dom"];
const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

const paraData = (dia: string) => new Date(`${dia}T00:00:00Z`);
const paraDia = (d: Date) => d.toISOString().slice(0, 10);

export function somarDias(dia: string, n: number): string {
  const d = paraData(dia);
  d.setUTCDate(d.getUTCDate() + n);
  return paraDia(d);
}

/** 0 = segunda ... 6 = domingo */
export const diaDaSemana = (dia: string) => (paraData(dia).getUTCDay() + 6) % 7;

export function diaValido(valor: string | undefined | null): valor is string {
  if (!valor || !/^\d{4}-\d{2}-\d{2}$/.test(valor)) return false;
  const d = paraData(valor);
  return !Number.isNaN(d.getTime()) && paraDia(d) === valor;
}

export const lerVisao = (v: string | undefined): Visao | "pendencias" => (v === "dia" || v === "semana" || v === "mes" ? v : "pendencias");
export const lerFormato = (v: string | undefined): Formato => (v === "lista" ? "lista" : "calendario");

export type Intervalo = {
  inicio: string; // primeiro dia exibido
  fim: string; // último dia exibido (inclusive)
  dias: string[]; // todos os dias exibidos (no mês, completa as semanas)
  anterior: string;
  proximo: string;
  titulo: string;
  mesReferencia?: string; // "AAAA-MM" na visão mensal, para esmaecer dias de outros meses
};

export function intervalo(visao: Visao, dia: string): Intervalo {
  const [ano, mes, d] = dia.split("-").map(Number);
  if (visao === "dia") {
    return {
      inicio: dia, fim: dia, dias: [dia],
      anterior: somarDias(dia, -1), proximo: somarDias(dia, 1),
      titulo: `${DIAS_SEMANA[diaDaSemana(dia)]}, ${d} de ${MESES[mes - 1]} de ${ano}`,
    };
  }
  if (visao === "semana") {
    const inicio = somarDias(dia, -diaDaSemana(dia));
    const dias = Array.from({ length: 7 }, (_, i) => somarDias(inicio, i));
    const fim = dias[6];
    const [, m1, d1] = inicio.split("-").map(Number);
    const [a2, m2, d2] = fim.split("-").map(Number);
    return {
      inicio, fim, dias,
      anterior: somarDias(inicio, -7), proximo: somarDias(inicio, 7),
      titulo: `Semana de ${d1}/${String(m1).padStart(2, "0")} a ${d2}/${String(m2).padStart(2, "0")}/${a2}`,
    };
  }
  const primeiro = `${ano}-${String(mes).padStart(2, "0")}-01`;
  const ultimo = paraDia(new Date(Date.UTC(ano, mes, 0)));
  const inicio = somarDias(primeiro, -diaDaSemana(primeiro));
  const fim = somarDias(ultimo, 6 - diaDaSemana(ultimo));
  const dias: string[] = [];
  for (let x = inicio; x <= fim; x = somarDias(x, 1)) dias.push(x);
  return {
    inicio, fim, dias,
    anterior: paraDia(new Date(Date.UTC(ano, mes - 2, 1))),
    proximo: paraDia(new Date(Date.UTC(ano, mes, 1))),
    titulo: `${MESES[mes - 1][0].toUpperCase()}${MESES[mes - 1].slice(1)} de ${ano}`,
    mesReferencia: primeiro.slice(0, 7),
  };
}

/** Limites da consulta ao banco: prazos ficam à meia-noite UTC; demais horários no fuso de São Paulo (-03:00). */
export function limitesConsulta(i: Pick<Intervalo, "inicio" | "fim">) {
  return { gte: new Date(`${i.inicio}T00:00:00Z`), lt: new Date(`${somarDias(i.fim, 1)}T03:00:00Z`) };
}

/** Agrupa itens por dia, usando a função que diz o dia de cada um. */
export function agruparPorDia<T>(itens: T[], diaDe: (x: T) => string, dias: string[]): Map<string, T[]> {
  const mapa = new Map<string, T[]>(dias.map((d) => [d, []]));
  for (const x of itens) mapa.get(diaDe(x))?.push(x);
  return mapa;
}
