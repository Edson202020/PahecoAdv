// Simulação de resultado de leilão de imóvel.
// Percentuais sobre o valor do lance; manutenção em reais por mês.

export interface PremissasLeilao {
  lance: number;
  comissaoPct: number;
  itbiPct: number;
  registroPct: number;
  imissaoPct: number;
  manutencaoMensal: number;
  manutencaoMeses: number;
  vendaPrevista: number;
  despesaVendaPct: number;
  irModo: "PF" | "MANUAL" | "NENHUM";
  irPct: number;
}

export interface ResultadoLeilao {
  comissao: number;
  itbi: number;
  registro: number;
  imissao: number;
  manutencao: number;
  custoAquisicao: number;
  custoTotal: number;
  despesaVenda: number;
  ganhoCapital: number;
  imposto: number;
  lucroAntesIr: number;
  lucroLiquido: number;
  retornoPct: number;
  retornoMensalPct: number;
}

const centavos = (v: number) => Math.round(v * 100) / 100;

/**
 * Imposto sobre ganho de capital da pessoa física com as alíquotas progressivas
 * do art. 21 da Lei 8.981/1995, na redação da Lei 13.259/2016:
 * 15% até R$ 5 milhões, 17,5% até R$ 10 milhões, 20% até R$ 30 milhões e 22,5% acima.
 * Não aplica isenções nem fatores de redução (Lei 11.196/2005): confirme com o contador.
 */
export function impostoGanhoCapitalPF(ganho: number): number {
  const faixas: [number, number][] = [
    [5_000_000, 0.15],
    [10_000_000, 0.175],
    [30_000_000, 0.2],
    [Infinity, 0.225],
  ];
  let anterior = 0;
  let imposto = 0;
  for (const [limite, aliquota] of faixas) {
    if (ganho <= anterior) break;
    imposto += (Math.min(ganho, limite) - anterior) * aliquota;
    anterior = limite;
  }
  return centavos(imposto);
}

export function simularLeilao(p: PremissasLeilao): ResultadoLeilao {
  const pct = (base: number, v: number) => (base * v) / 100;
  const comissao = pct(p.lance, p.comissaoPct);
  const itbi = pct(p.lance, p.itbiPct);
  const registro = pct(p.lance, p.registroPct);
  const imissao = pct(p.lance, p.imissaoPct);
  const manutencao = p.manutencaoMensal * p.manutencaoMeses;
  const custoAquisicao = p.lance + comissao + itbi + registro + imissao;
  const custoTotal = custoAquisicao + manutencao;
  const despesaVenda = pct(p.vendaPrevista, p.despesaVendaPct);
  // Base do IR: venda menos despesas de venda menos custo de aquisição (sem a manutenção).
  const ganhoCapital = Math.max(0, p.vendaPrevista - despesaVenda - custoAquisicao);
  const imposto =
    p.irModo === "PF" ? impostoGanhoCapitalPF(ganhoCapital) : p.irModo === "MANUAL" ? pct(ganhoCapital, p.irPct) : 0;
  const lucroAntesIr = p.vendaPrevista - despesaVenda - custoTotal;
  const lucroLiquido = lucroAntesIr - imposto;
  const retornoPct = custoTotal > 0 ? (lucroLiquido / custoTotal) * 100 : 0;
  const retornoMensalPct = p.manutencaoMeses > 0 ? retornoPct / p.manutencaoMeses : 0;
  return {
    comissao: centavos(comissao),
    itbi: centavos(itbi),
    registro: centavos(registro),
    imissao: centavos(imissao),
    manutencao: centavos(manutencao),
    custoAquisicao: centavos(custoAquisicao),
    custoTotal: centavos(custoTotal),
    despesaVenda: centavos(despesaVenda),
    ganhoCapital: centavos(ganhoCapital),
    imposto: centavos(imposto),
    lucroAntesIr: centavos(lucroAntesIr),
    lucroLiquido: centavos(lucroLiquido),
    retornoPct: Math.round(retornoPct * 100) / 100,
    retornoMensalPct: Math.round(retornoMensalPct * 100) / 100,
  };
}

/** Lê um valor digitado no padrão brasileiro (1.234,56) ou com ponto decimal. */
export function lerNumero(valor: FormDataEntryValue | null | undefined): number | null {
  if (typeof valor !== "string") return null;
  let t = valor.replace(/[^\d.,-]/g, "");
  if (!t) return null;
  // "650.000" sem vírgula é milhar, não decimal.
  if (t.includes(",") || /^-?\d{1,3}(\.\d{3})+$/.test(t)) t = t.replace(/\./g, "").replace(",", ".");
  const n = Number(t);
  return Number.isFinite(n) ? n : null;
}
