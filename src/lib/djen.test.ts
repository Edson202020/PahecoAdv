import { describe, expect, it } from "vitest";
import { converterComunicacao, lerOab, urlComunicacoes } from "./djen";

describe("DJEN", () => {
  it("lê a OAB em vários formatos", () => {
    expect(lerOab("SP 260.986")).toEqual({ numero: "260986", uf: "SP" });
    expect(lerOab("260986/SP")).toEqual({ numero: "260986", uf: "SP" });
    expect(lerOab("OAB/SP 260.986")).toEqual({ numero: "260986", uf: "SP" });
    expect(lerOab("260.986-sp")).toEqual({ numero: "260986", uf: "SP" });
    expect(lerOab("260986")).toBeNull();
    expect(lerOab("")).toBeNull();
  });

  it("monta a consulta por OAB e período em datas de Brasília", () => {
    const url = new URL(urlComunicacoes({ numero: "260986", uf: "SP" }, new Date("2026-12-05T12:00:00Z"), new Date("2026-12-06T02:00:00Z"), 2));
    expect(url.searchParams.get("numeroOab")).toBe("260986");
    expect(url.searchParams.get("ufOab")).toBe("SP");
    expect(url.searchParams.get("dataDisponibilizacaoInicio")).toBe("2026-12-05");
    // 02h UTC do dia 6 ainda é dia 5 em Brasília
    expect(url.searchParams.get("dataDisponibilizacaoFim")).toBe("2026-12-05");
    expect(url.searchParams.get("pagina")).toBe("2");
  });

  it("converte a comunicação com tribunal, órgão e número do processo", () => {
    const pub = converterComunicacao(
      {
        id: 123,
        data_disponibilizacao: "2026-12-04",
        siglaTribunal: "STJ",
        tipoComunicacao: "Intimação",
        nomeOrgao: "Terceira Turma",
        texto: "Intimação no REsp. Processo 1139702-32.2023.8.26.0100.",
        numeroprocessocommascara: "1139702-32.2023.8.26.0100",
      },
      new Date(),
    );
    expect(pub.idExterno).toBe("123");
    expect(pub.diario).toBe("DJEN STJ");
    expect(pub.orgao).toBe("STJ · Intimação");
    expect(pub.vara).toBe("Terceira Turma");
    expect(pub.numeroProcesso).toBe("1139702-32.2023.8.26.0100");
    expect(pub.dataDisponibilizacao.toISOString().slice(0, 10)).toBe("2026-12-04");
  });
});
