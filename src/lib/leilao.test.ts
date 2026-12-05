import { describe, expect, it } from "vitest";
import { impostoGanhoCapitalPF, lerNumero, simularLeilao } from "./leilao";

describe("imposto sobre ganho de capital (pessoa física)", () => {
  it("aplica 15% até R$ 5 milhões", () => {
    expect(impostoGanhoCapitalPF(100_000)).toBe(15_000);
    expect(impostoGanhoCapitalPF(0)).toBe(0);
  });
  it("é progressivo por faixa", () => {
    // 5 mi a 15% + 1 mi a 17,5%
    expect(impostoGanhoCapitalPF(6_000_000)).toBe(750_000 + 175_000);
    // 5 mi a 15% + 5 mi a 17,5% + 20 mi a 20% + 10 mi a 22,5%
    expect(impostoGanhoCapitalPF(40_000_000)).toBe(750_000 + 875_000 + 4_000_000 + 2_250_000);
  });
});

describe("simulação de leilão", () => {
  const base = {
    lance: 400_000,
    comissaoPct: 5,
    itbiPct: 3,
    registroPct: 1,
    imissaoPct: 2.5,
    manutencaoMensal: 1_000,
    manutencaoMeses: 10,
    vendaPrevista: 600_000,
    despesaVendaPct: 0,
    irModo: "PF" as const,
    irPct: 15,
  };

  it("soma custos e calcula IR sem a manutenção na base", () => {
    const r = simularLeilao(base);
    expect(r.custoAquisicao).toBe(446_000);
    expect(r.custoTotal).toBe(456_000);
    expect(r.ganhoCapital).toBe(154_000);
    expect(r.imposto).toBe(23_100);
    expect(r.lucroAntesIr).toBe(144_000);
    expect(r.lucroLiquido).toBe(120_900);
  });

  it("não cobra IR quando há prejuízo ou o modo é nenhum", () => {
    expect(simularLeilao({ ...base, vendaPrevista: 300_000 }).imposto).toBe(0);
    expect(simularLeilao({ ...base, irModo: "NENHUM" }).imposto).toBe(0);
  });
});

describe("lerNumero", () => {
  it("entende o formato brasileiro", () => {
    expect(lerNumero("1.234,56")).toBe(1234.56);
    expect(lerNumero("R$ 650.000,00")).toBe(650000);
    expect(lerNumero("2.5")).toBe(2.5);
    expect(lerNumero("650.000")).toBe(650000);
    expect(lerNumero("")).toBeNull();
  });
});
