import { describe, expect, it } from "vitest";
import { horasDecimais, parcelar, somarMeses, subtotal, totalizar } from "./calculo-honorarios";

describe("cálculo de honorários", () => {
  const itens = [
    { tipo: "HORAS" as const, quantidade: "10", valorUnitario: "450" },
    { tipo: "HONORARIO_FIXO" as const, quantidade: 1, valorUnitario: 2000 },
    { tipo: "DESLOCAMENTO" as const, quantidade: 120, valorUnitario: "1.10" },
    { tipo: "DESPESA" as const, quantidade: 1, valorUnitario: "87.40" },
  ];

  it("separa honorários e custos e aplica o desconto só nos honorários", () => {
    expect(subtotal(itens[2])).toBe(132);
    expect(totalizar(itens, 500)).toEqual({
      horas: 10,
      honorarios: 6500,
      desconto: 500,
      honorariosLiquidos: 6000,
      custos: 219.4,
      total: 6219.4,
    });
  });

  it("desconto não passa dos honorários nem fica negativo", () => {
    expect(totalizar(itens, 99999).honorariosLiquidos).toBe(0);
    expect(totalizar(itens, -10).desconto).toBe(0);
  });

  it("parcela com centavos na primeira e respeita fim de mês", () => {
    const p = parcelar(1000, 3, new Date("2027-01-31T00:00:00Z"));
    expect(p.map((x) => x.valor)).toEqual([333.34, 333.33, 333.33]);
    expect(p.map((x) => x.vencimento.toISOString().slice(0, 10))).toEqual(["2027-01-31", "2027-02-28", "2027-03-31"]);
    expect(p.reduce((s, x) => s + x.valor, 0)).toBeCloseTo(1000, 2);
  });

  it("soma meses e formata horas", () => {
    expect(somarMeses(new Date("2026-12-15T00:00:00Z"), 1).toISOString().slice(0, 10)).toBe("2027-01-15");
    expect(horasDecimais(1.5)).toBe("1h30");
    expect(horasDecimais("2.25")).toBe("2h15");
  });
});
