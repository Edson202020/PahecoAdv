import { beforeAll, describe, expect, it } from "vitest";
import { cifrar, decifrar, finalDaChave } from "./cripto";

describe("cifra de chaves de API", () => {
  beforeAll(() => { process.env.CHAVE_CRIPTOGRAFIA = "segredo-de-teste"; });

  it("cifra e decifra, com resultado diferente a cada vez", () => {
    const a = cifrar("sk-chave-123"), b = cifrar("sk-chave-123");
    expect(a).not.toBe(b);
    expect(a).not.toContain("sk-chave");
    expect(decifrar(a)).toBe("sk-chave-123");
  });

  it("recusa texto adulterado ou outra chave mestra", () => {
    const a = cifrar("sk-chave-123");
    const partes = a.split(":");
    partes[3] = Buffer.from("outra coisa").toString("base64");
    expect(() => decifrar(partes.join(":"))).toThrow();
    process.env.CHAVE_CRIPTOGRAFIA = "outro-segredo";
    expect(() => decifrar(a)).toThrow();
    process.env.CHAVE_CRIPTOGRAFIA = "segredo-de-teste";
  });

  it("mostra só o final", () => expect(finalDaChave(" sk-abcdef1234 ")).toBe("1234"));
});
