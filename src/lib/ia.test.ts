import { afterEach, describe, expect, it, vi } from "vitest";
import { perguntarIA, mensagemErroIA, ErroIA } from "./ia";

type Chamada = { url: string; init: RequestInit };
function mockFetch(resposta: unknown, status = 200) {
  const chamadas: Chamada[] = [];
  vi.stubGlobal("fetch", async (url: string, init: RequestInit) => {
    chamadas.push({ url, init });
    return new Response(JSON.stringify(resposta), { status, headers: { "content-type": "application/json" } });
  });
  return chamadas;
}
afterEach(() => vi.unstubAllGlobals());

describe("sistemas de IA", () => {
  it("ChatGPT: Chat Completions com instruções de sistema e chave no cabeçalho", async () => {
    const ch = mockFetch({ model: "m-1", choices: [{ message: { content: "Parecer" }, finish_reason: "stop" }] });
    const r = await perguntarIA({ id: "c", nome: "GPT", provedor: "OPENAI", modelo: "m-1", urlBase: null, chave: "sk-1" }, "SIS", "MSG");
    expect(r).toEqual({ texto: "Parecer", modelo: "m-1", recusado: false });
    expect(ch[0].url).toBe("https://api.openai.com/v1/chat/completions");
    expect((ch[0].init.headers as Record<string, string>).authorization).toBe("Bearer sk-1");
    expect(JSON.parse(String(ch[0].init.body)).messages).toEqual([{ role: "system", content: "SIS" }, { role: "user", content: "MSG" }]);
  });

  it("Compatível usa o endereço cadastrado", async () => {
    const ch = mockFetch({ choices: [{ message: { content: "ok" } }] });
    await perguntarIA({ id: "c", nome: "X", provedor: "COMPATIVEL", modelo: "m", urlBase: "https://api.exemplo.com/v1/", chave: "k" }, "S", "M");
    expect(ch[0].url).toBe("https://api.exemplo.com/v1/chat/completions");
  });

  it("Gemini: generateContent com systemInstruction e x-goog-api-key", async () => {
    const ch = mockFetch({ modelVersion: "g-1", candidates: [{ content: { parts: [{ text: "Par" }, { text: "ecer" }] }, finishReason: "STOP" }] });
    const r = await perguntarIA({ id: "c", nome: "G", provedor: "GEMINI", modelo: "g-1", urlBase: null, chave: "AIza" }, "SIS", "MSG");
    expect(r.texto).toBe("Parecer");
    expect(ch[0].url).toBe("https://generativelanguage.googleapis.com/v1beta/models/g-1:generateContent");
    expect((ch[0].init.headers as Record<string, string>)["x-goog-api-key"]).toBe("AIza");
    const corpo = JSON.parse(String(ch[0].init.body));
    expect(corpo.systemInstruction.parts[0].text).toBe("SIS");
    expect(corpo.contents[0].parts[0].text).toBe("MSG");
  });

  it("bloqueio e erros viram mensagens legíveis", async () => {
    mockFetch({ promptFeedback: { blockReason: "SAFETY" } });
    const r = await perguntarIA({ id: "c", nome: "G", provedor: "GEMINI", modelo: "g", urlBase: null, chave: "k" }, "S", "M");
    expect(r.recusado).toBe(true);
    mockFetch({ error: "x" }, 401);
    const e = await perguntarIA({ id: "c", nome: "GPT", provedor: "OPENAI", modelo: "m", urlBase: null, chave: "k" }, "S", "M").catch((x) => x);
    expect(e).toBeInstanceOf(ErroIA);
    expect(mensagemErroIA(e)).toContain("Chave recusada");
  });
});

import { linkNotebookValido, temApi } from "./ia";

describe("NotebookLM", () => {
  it("aceita só links https do NotebookLM e não responde pela API", async () => {
    expect(linkNotebookValido("https://notebooklm.google.com/notebook/abc-123")).toBe(true);
    expect(linkNotebookValido("https://notebooklm.cloud.google.com/global/notebook/x")).toBe(true);
    expect(linkNotebookValido("http://notebooklm.google.com/notebook/abc")).toBe(false);
    expect(linkNotebookValido("https://notebooklm.google.com.golpe.com/x")).toBe(false);
    expect(linkNotebookValido("javascript:alert(1)")).toBe(false);
    expect(temApi("NOTEBOOKLM")).toBe(false);
    await expect(perguntarIA({ id: "n", nome: "NB", provedor: "NOTEBOOKLM", modelo: null, urlBase: null }, "S", "M")).rejects.toBeInstanceOf(ErroIA);
  });
});
