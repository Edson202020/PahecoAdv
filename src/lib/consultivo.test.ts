import { describe, expect, it } from "vitest";
import { formatarHoras, lerHoras, resumirTimesheet } from "./consultivo";

describe("lerHoras", () => {
  it("aceita os formatos usuais", () => {
    expect(lerHoras("1:30")).toBe(90);
    expect(lerHoras("1h30")).toBe(90);
    expect(lerHoras("2h")).toBe(120);
    expect(lerHoras("1,5")).toBe(90);
    expect(lerHoras("0.25")).toBe(15);
    expect(lerHoras("45min")).toBe(45);
    expect(lerHoras(" 3 ")).toBe(180);
  });
  it("recusa valores inválidos", () => {
    expect(lerHoras("")).toBeNull();
    expect(lerHoras("1:75")).toBeNull();
    expect(lerHoras("abc")).toBeNull();
    expect(lerHoras("0")).toBeNull();
    expect(lerHoras("30h")).toBeNull();
    expect(lerHoras(null)).toBeNull();
  });
});

describe("timesheet", () => {
  it("formata horas", () => {
    expect(formatarHoras(90)).toBe("1h30");
    expect(formatarHoras(5)).toBe("0h05");
  });
  it("soma só o faturável ainda não faturado", () => {
    const r = resumirTimesheet([
      { minutos: 90, faturavel: true, valorHora: "400", faturadoEm: null },
      { minutos: 30, faturavel: false, valorHora: "400", faturadoEm: null },
      { minutos: 60, faturavel: true, valorHora: "400", faturadoEm: new Date() },
    ]);
    expect(r).toEqual({ total: 180, faturavel: 150, aFaturarMin: 90, aFaturarValor: 600 });
  });
});
