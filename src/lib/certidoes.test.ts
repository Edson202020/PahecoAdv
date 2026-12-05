import { describe, expect, it } from "vitest";
import { dadosFaltantes, orgaoPorCodigo } from "./certidoes";

describe("dados faltantes para certidões", () => {
  const criminal = orgaoPorCodigo("tjsp-criminal")!;
  it("aponta o que falta para pessoa física", () => {
    expect(dadosFaltantes(criminal, { tipo: "FISICA", nome: "Fulano", cpfCnpj: "12345678909" })).toEqual(["rg", "nascimento", "mae"]);
  });
  it("não exige RG nem nome da mãe de empresa", () => {
    expect(dadosFaltantes(criminal, { tipo: "JURIDICA", nome: "Empresa", cpfCnpj: "1", nascimento: "2010-01-01" })).toEqual([]);
  });
});
