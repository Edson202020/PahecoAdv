import { describe, expect, it } from "vitest";
import { conferirDuploComando, exigeDuploComando, normalizarDuploComando } from "./duplo-comando";

const form = (o: Record<string, string>) => {
  const f = new FormData();
  for (const [k, v] of Object.entries(o)) f.set(k, v);
  return f;
};

describe("duplo comando", () => {
  it("vale para tudo enquanto o escritório não salvou a configuração", () => {
    expect(exigeDuploComando(null, "processos")).toBe(true);
    expect(exigeDuploComando({ duploComando: ["casos"] }, "processos")).toBe(false);
    expect(exigeDuploComando({ duploComando: ["casos"] }, "casos")).toBe(true);
  });

  it("normaliza a lista e descarta valores desconhecidos", () => {
    expect(normalizarDuploComando(["casos", "x", "publicacoes"])).toEqual(["publicacoes", "casos"]);
  });

  it("exige a caixa de ciência e a palavra de confirmação", () => {
    expect(conferirDuploComando(form({}), true)).toMatch(/ciente/);
    expect(conferirDuploComando(form({ ciente: "1", confirmacao: "sim" }), true)).toMatch(/EXCLUIR/);
    expect(conferirDuploComando(form({ ciente: "1", confirmacao: " excluir " }), true)).toBeNull();
  });

  it("sem duplo comando ainda pede uma confirmação simples", () => {
    expect(conferirDuploComando(form({}), false)).toMatch(/Confirme/);
    expect(conferirDuploComando(form({ confirmado: "1" }), false)).toBeNull();
  });
});
