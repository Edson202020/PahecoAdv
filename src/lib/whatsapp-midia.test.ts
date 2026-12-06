import { afterEach, describe, expect, it, vi } from "vitest";
import { baixarMidia, transcreverAudio } from "./whatsapp-midia";

afterEach(() => vi.unstubAllGlobals());

describe("Mídia e degravação do WhatsApp", () => {
  it("localiza a mídia na Meta e baixa o arquivo com o token", async () => {
    const chamadas: [string, RequestInit | undefined][] = [];
    vi.stubGlobal("fetch", async (url: string, init?: RequestInit) => {
      chamadas.push([url, init]);
      if (url.includes("graph.facebook.com")) return Response.json({ url: "https://cdn.exemplo/arquivo", mime_type: "audio/ogg; codecs=opus", file_size: 3 });
      return new Response(new Uint8Array([1, 2, 3]));
    });
    const r = await baixarMidia("MID1", "TOKEN");
    expect(r.mime).toBe("audio/ogg; codecs=opus");
    expect([...r.dados]).toEqual([1, 2, 3]);
    expect(chamadas[0][0]).toMatch(/graph\.facebook\.com\/v\d+\.\d+\/MID1$/);
    expect(chamadas.every(([, i]) => (i?.headers as Record<string, string>).authorization === "Bearer TOKEN")).toBe(true);
  });

  it("recusa arquivo acima de 16 MB", async () => {
    vi.stubGlobal("fetch", async () => Response.json({ url: "https://cdn.exemplo/x", file_size: 17 * 1024 * 1024 }));
    await expect(baixarMidia("MID2", "T")).rejects.toThrow("16 MB");
  });

  it("envia o áudio em português e devolve o texto", async () => {
    let form: FormData | undefined;
    vi.stubGlobal("fetch", async (_: string, init?: RequestInit) => {
      form = init?.body as FormData;
      return Response.json({ text: " Doutor, a audiência foi remarcada para dia 20/01. " });
    });
    const texto = await transcreverAudio(Buffer.from([1, 2]), "audio/ogg; codecs=opus", "CHAVE");
    expect(texto).toBe("Doutor, a audiência foi remarcada para dia 20/01.");
    expect(form?.get("language")).toBe("pt");
    expect((form?.get("file") as File).name).toBe("audio.ogg");
  });

  it("informa erro do serviço de transcrição", async () => {
    vi.stubGlobal("fetch", async () => new Response("x", { status: 401 }));
    await expect(transcreverAudio(Buffer.from([1]), "audio/ogg", "C")).rejects.toThrow("401");
  });
});
