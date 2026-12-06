import { describe, expect, it } from "vitest";
import { AGENTES, AVISO_CONFERIR, LEIS, PORTAIS, filtrarAgentes, promptAgente, promptCoordenador, sugerirNucleo } from "./agentes";

describe("agentes especialistas", () => {
  it("catálogo consistente: ids únicos, leis e portais existentes, links oficiais", () => {
    const ids = AGENTES.map((a) => a.id);
    expect(new Set(ids).size).toBe(ids.length);
    for (const a of AGENTES) {
      for (const k of a.leis) expect(LEIS[k], `${a.id}:${k}`).toBeDefined();
      for (const t of a.trib) expect(PORTAIS[t], `${a.id}:${t}`).toBeDefined();
    }
    for (const [, url] of Object.values(LEIS)) expect(url).toMatch(/^https:\/\/www\.planalto\.gov\.br\//);
  });

  it("sugere o núcleo pela área e pelo tipo de serviço", () => {
    expect(sugerirNucleo("TRABALHISTA")).toEqual(["trab"]);
    expect(sugerirNucleo("PREVIDENCIARIO")).toEqual(["prev"]);
    expect(sugerirNucleo("FAMILIA_SUCESSOES", "Holding familiar Silva")).toEqual(["fam", "holdfam"]);
    expect(sugerirNucleo("OUTRA")).toEqual(["geral"]);
  });

  it("filtra ids desconhecidos e repetidos", () => {
    expect(filtrarAgentes(["prev", "x", "trab", "prev"])).toEqual(["trab", "prev"].sort((a, b) => ids(a) - ids(b)));
  });

  it("instruções trazem as regras, as fontes e o aviso de conferência", () => {
    const a = AGENTES.find((x) => x.id === "trab")!;
    const p = promptAgente(a, "Parecer jurídico", ["trab", "prev"]);
    expect(p).toContain(AVISO_CONFERIR);
    expect(p).toContain("Nunca invente");
    expect(p).toContain(LEIS.clt[1]);
    expect(p).toContain(PORTAIS.TST);
    expect(p).toContain("Previdenciário");
    expect(p).not.toMatch(/[–—]/);
    expect(promptCoordenador("Parecer jurídico", ["A", "B"])).toContain("Divergências");
  });
});

const ids = (id: string) => AGENTES.findIndex((a) => a.id === id);

import { blocoPadroes } from "./agentes";

describe("padrões de redação", () => {
  it("entram antes das regras obrigatórias, com o pessoal prevalecendo sobre o do escritório", () => {
    const a = AGENTES.find((x) => x.id === "civil")!;
    const p = promptAgente(a, "Parecer jurídico", undefined, { escritorio: ["Usar Vossa Senhoria."], pessoal: ["Pedidos numerados."] });
    expect(p.indexOf("Usar Vossa Senhoria.")).toBeGreaterThan(0);
    expect(p.indexOf("Pedidos numerados.")).toBeLessThan(p.indexOf("REGRAS OBRIGATÓRIAS"));
    expect(p).toContain("regras obrigatórias, que sempre prevalecem");
    expect(blocoPadroes({ escritorio: ["  "], pessoal: [] })).toBe("");
    expect(promptCoordenador("Parecer jurídico", ["A"], { pessoal: ["Síntese curta."] })).toContain("Síntese curta.");
  });
});
