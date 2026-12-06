import { describe, expect, it } from "vitest";
import { OPCIONAIS, PRINCIPAIS, modulosEfetivos, normalizarModulos } from "./modulos";

describe("módulos", () => {
  it("principais são clientes, agenda, financeiro e secretária, sempre presentes", () => {
    expect(PRINCIPAIS).toEqual(["clientes", "agenda", "financeiro", "secretaria"]);
    expect(normalizarModulos([])).toEqual(PRINCIPAIS);
    expect(normalizarModulos(["xyz"])).toEqual(PRINCIPAIS);
  });

  it("publicações acompanha processos e não fica sem ele", () => {
    expect(normalizarModulos(["processos"])).toContain("publicacoes");
    expect(normalizarModulos(["publicacoes"])).not.toContain("publicacoes");
  });

  it("efetivos: interseção com o escritório; sócio vê todos os do escritório", () => {
    const esc = ["processos", "consultivo", "agentes"];
    expect(modulosEfetivos(esc, { perfil: "ADVOGADO", modulos: ["consultivo", "leiloes"] })).toEqual([...PRINCIPAIS, "consultivo"]);
    expect(modulosEfetivos(esc, { perfil: "SOCIO", modulos: [] })).toEqual([...PRINCIPAIS, "processos", "publicacoes", "consultivo", "agentes"]);
    expect(modulosEfetivos(null, { perfil: "ADVOGADO", modulos: OPCIONAIS })).toHaveLength(PRINCIPAIS.length + OPCIONAIS.length);
  });
});
