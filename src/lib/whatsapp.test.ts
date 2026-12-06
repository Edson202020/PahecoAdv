import { createHmac } from "node:crypto";
import { describe, expect, it } from "vitest";
import { extrairMensagens, mesmoTelefone, sugerirData, verificarAssinatura } from "./whatsapp";

const payload = {
  object: "whatsapp_business_account",
  entry: [{
    changes: [{
      value: {
        contacts: [{ wa_id: "5511987654321", profile: { name: "Maria Souza" } }],
        messages: [
          { id: "wamid.1", from: "5511987654321", timestamp: "1765000000", type: "text", text: { body: "Recebi intimação, audiência dia 15/12" } },
          { id: "wamid.2", from: "5511987654321", timestamp: "1765000100", type: "document", document: { id: "MID9", filename: "sentenca.pdf", caption: "segue" } },
        ],
      },
    }],
  }],
};

describe("WhatsApp", () => {
  it("valida a assinatura da Meta e recusa a adulterada", () => {
    const corpo = JSON.stringify(payload);
    const assinatura = "sha256=" + createHmac("sha256", "segredo").update(corpo).digest("hex");
    expect(verificarAssinatura(corpo, assinatura, "segredo")).toBe(true);
    expect(verificarAssinatura(corpo + " ", assinatura, "segredo")).toBe(false);
    expect(verificarAssinatura(corpo, null, "segredo")).toBe(false);
  });

  it("extrai texto, contato e mídia", () => {
    const [a, b] = extrairMensagens(payload);
    expect(a).toMatchObject({ waId: "wamid.1", telefone: "5511987654321", nomeContato: "Maria Souza", tipo: "text" });
    expect(a.texto).toContain("15/12");
    expect(a.recebidaEm.toISOString()).toBe(new Date(1765000000 * 1000).toISOString());
    expect(b).toMatchObject({ tipo: "document", midiaId: "MID9", texto: "[Documento recebido: sentenca.pdf · segue]" });
  });

  it("ignora avisos de entrega sem mensagens", () => {
    expect(extrairMensagens({ entry: [{ changes: [{ value: { statuses: [{ id: "x" }] } }] }] })).toEqual([]);
    expect(extrairMensagens(null)).toEqual([]);
  });

  it("reconhece o mesmo telefone com ou sem +55 e nono dígito", () => {
    expect(mesmoTelefone("5511987654321", "(11) 98765-4321")).toBe(true);
    expect(mesmoTelefone("551187654321", "(11) 98765-4321")).toBe(true);
    expect(mesmoTelefone("5511987654321", "(21) 98765-4321")).toBe(false);
    expect(mesmoTelefone("5511987654321", null)).toBe(false);
  });

  it("sugere a data citada na mensagem", () => {
    const base = new Date("2026-12-06T15:00:00Z");
    expect(sugerirData("audiência dia 15/12", base)).toBe("2026-12-15");
    expect(sugerirData("vence 10/01", base)).toBe("2027-01-10");
    expect(sugerirData("perícia em 3 de fevereiro de 2027", base)).toBe("2027-02-03");
    expect(sugerirData("me liga amanhã", base)).toBe("2026-12-07");
    expect(sugerirData("31/02", base)).toBeNull();
    expect(sugerirData("bom dia", base)).toBeNull();
  });
});
