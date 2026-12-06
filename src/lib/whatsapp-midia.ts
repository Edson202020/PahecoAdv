import { db } from "./db";

// Arquivos recebidos pelo WhatsApp e degravação de áudios.
//
// 1. Download: a Cloud API da Meta entrega só o identificador da mídia. Com o token de acesso
//    (WHATSAPP_ACCESS_TOKEN), GET /{versão}/{id-da-mídia} devolve a URL temporária, e um segundo GET
//    nessa URL, com o mesmo token, devolve o arquivo.
// 2. Degravação: o áudio é enviado a um serviço de transcrição compatível com a API
//    /v1/audio/transcriptions (padrão OpenAI, aceito também por outros provedores).
//    Configure TRANSCRICAO_API_KEY e, se quiser outro provedor ou modelo, TRANSCRICAO_API_URL e TRANSCRICAO_MODELO.

const LIMITE_BYTES = 16 * 1024 * 1024;
const graph = () => (process.env.WHATSAPP_GRAPH_URL || "https://graph.facebook.com") + "/" + (process.env.WHATSAPP_GRAPH_VERSION || "v23.0");

export const AVISO_DEGRAVACAO = "Degravação automática. Conferir com o áudio original antes de usar como prova ou citar.";

export async function baixarMidia(midiaId: string, token: string): Promise<{ dados: Buffer; mime: string }> {
  const auth = { authorization: `Bearer ${token}` };
  const info = await fetch(`${graph()}/${encodeURIComponent(midiaId)}`, { headers: auth, cache: "no-store" });
  if (!info.ok) throw new Error(`Meta respondeu ${info.status} ao localizar a mídia`);
  const { url, mime_type, file_size } = (await info.json()) as { url?: string; mime_type?: string; file_size?: number };
  if (!url) throw new Error("Meta não informou o endereço da mídia");
  if (file_size && file_size > LIMITE_BYTES) throw new Error("Arquivo acima de 16 MB");
  const arq = await fetch(url, { headers: auth, cache: "no-store" });
  if (!arq.ok) throw new Error(`Meta respondeu ${arq.status} ao baixar a mídia`);
  const dados = Buffer.from(await arq.arrayBuffer());
  if (dados.length > LIMITE_BYTES) throw new Error("Arquivo acima de 16 MB");
  return { dados, mime: mime_type || arq.headers.get("content-type") || "application/octet-stream" };
}

const EXTENSAO: Record<string, string> = {
  "audio/ogg": "ogg",
  "audio/mpeg": "mp3",
  "audio/mp4": "m4a",
  "audio/aac": "m4a",
  "audio/amr": "amr",
  "audio/wav": "wav",
  "audio/webm": "webm",
};

export async function transcreverAudio(dados: Buffer, mime: string, chave: string): Promise<string> {
  const base = mime.split(";")[0].trim();
  const form = new FormData();
  form.append("file", new Blob([new Uint8Array(dados)], { type: base }), `audio.${EXTENSAO[base] ?? "ogg"}`);
  form.append("model", process.env.TRANSCRICAO_MODELO || "whisper-1");
  form.append("language", "pt");
  form.append("response_format", "json");
  const r = await fetch(process.env.TRANSCRICAO_API_URL || "https://api.openai.com/v1/audio/transcriptions", {
    method: "POST",
    headers: { authorization: `Bearer ${chave}` },
    body: form,
  });
  if (!r.ok) throw new Error(`Serviço de transcrição respondeu ${r.status}`);
  const corpo = (await r.json()) as { text?: string };
  const texto = (corpo.text ?? "").trim();
  if (!texto) throw new Error("Transcrição vazia (áudio sem fala reconhecível)");
  return texto;
}

/** Baixa a mídia da mensagem (guarda a cópia) e, se for áudio, degrava. Nunca lança erro: registra na mensagem. */
export async function processarMidia(mensagemId: string) {
  const m = await db.mensagemWhatsapp.findUnique({
    where: { id: mensagemId },
    select: { id: true, tipo: true, midiaId: true, midiaDados: true, midiaTipo: true },
  });
  if (!m?.midiaId) return;
  const audio = m.tipo === "audio";
  const token = process.env.WHATSAPP_ACCESS_TOKEN;
  try {
    let dados: Buffer;
    let mime = m.midiaTipo ?? "";
    if (m.midiaDados) {
      dados = Buffer.from(m.midiaDados);
    } else {
      if (!token) {
        if (audio) await marcar(m.id, "SEM_CONFIG", "WHATSAPP_ACCESS_TOKEN não configurado: o áudio não pôde ser baixado.");
        return;
      }
      const baixado = await baixarMidia(m.midiaId, token);
      dados = baixado.dados;
      mime = baixado.mime;
      await db.mensagemWhatsapp.update({ where: { id: m.id }, data: { midiaDados: new Uint8Array(dados), midiaTipo: mime } });
    }
    if (!audio) return;
    const chave = process.env.TRANSCRICAO_API_KEY;
    if (!chave) return marcar(m.id, "SEM_CONFIG", "TRANSCRICAO_API_KEY não configurada: o áudio foi guardado, mas não degravado.");
    await marcar(m.id, "PENDENTE", null);
    const texto = await transcreverAudio(dados, mime, chave);
    await db.mensagemWhatsapp.update({
      where: { id: m.id },
      data: { transcricao: texto, transcricaoStatus: "OK", transcricaoErro: null },
    });
  } catch (e) {
    if (audio) await marcar(m.id, "ERRO", (e as Error).message);
  }
}

function marcar(id: string, status: string, erro: string | null) {
  return db.mensagemWhatsapp.update({ where: { id }, data: { transcricaoStatus: status, transcricaoErro: erro } });
}
