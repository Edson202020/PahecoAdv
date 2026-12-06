import { describe, expect, it } from "vitest";
import { agruparPorDia, diaDaSemana, diaValido, intervalo, limitesConsulta, lerFormato, lerVisao, somarDias } from "./agenda-visao";

describe("visões da agenda", () => {
  it("dia: navega um dia para trás e para frente", () => {
    const i = intervalo("dia", "2026-12-31");
    expect(i.dias).toEqual(["2026-12-31"]);
    expect(i.anterior).toBe("2026-12-30");
    expect(i.proximo).toBe("2027-01-01");
    expect(i.titulo).toBe("Qui, 31 de dezembro de 2026");
  });

  it("semana: de segunda a domingo, atravessando o mês", () => {
    const i = intervalo("semana", "2026-12-06"); // domingo
    expect(i.inicio).toBe("2026-11-30");
    expect(i.fim).toBe("2026-12-06");
    expect(i.dias).toHaveLength(7);
    expect(i.proximo).toBe("2026-12-07");
    expect(i.anterior).toBe("2026-11-23");
  });

  it("mês: completa as semanas e navega entre meses", () => {
    const i = intervalo("mes", "2027-02-15");
    expect(i.inicio).toBe("2027-02-01"); // 1º/02/2027 é segunda
    expect(i.fim).toBe("2027-02-28"); // domingo
    expect(i.dias).toHaveLength(28);
    expect(i.anterior).toBe("2027-01-01");
    expect(i.proximo).toBe("2027-03-01");
    const dez = intervalo("mes", "2026-12-06");
    expect(dez.inicio).toBe("2026-11-30");
    expect(dez.fim).toBe("2027-01-03");
    expect(dez.dias.length % 7).toBe(0);
    expect(dez.titulo).toBe("Dezembro de 2026");
    expect(intervalo("mes", "2027-01-31").anterior).toBe("2026-12-01");
  });

  it("valida datas e parâmetros", () => {
    expect(diaValido("2026-02-29")).toBe(false);
    expect(diaValido("2028-02-29")).toBe(true);
    expect(diaValido("x")).toBe(false);
    expect(lerVisao("mes")).toBe("mes");
    expect(lerVisao("outra")).toBe("pendencias");
    expect(lerFormato("lista")).toBe("lista");
    expect(lerFormato(undefined)).toBe("calendario");
    expect(diaDaSemana("2026-12-07")).toBe(0);
    expect(somarDias("2026-02-28", 1)).toBe("2026-03-01");
  });

  it("limites da consulta cobrem o fuso de São Paulo", () => {
    const l = limitesConsulta({ inicio: "2026-12-07", fim: "2026-12-07" });
    expect(l.gte.toISOString()).toBe("2026-12-07T00:00:00.000Z");
    expect(l.lt.toISOString()).toBe("2026-12-08T03:00:00.000Z");
  });

  it("agrupa por dia e ignora o que está fora", () => {
    const m = agruparPorDia(["2026-12-07", "2026-12-07", "2026-12-20"], (x) => x, ["2026-12-07", "2026-12-08"]);
    expect(m.get("2026-12-07")).toHaveLength(2);
    expect(m.get("2026-12-08")).toEqual([]);
    expect(m.has("2026-12-20")).toBe(false);
  });
});
