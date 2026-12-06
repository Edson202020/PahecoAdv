import { createHmac, timingSafeEqual } from "node:crypto";
import { db } from "./db";
import { somenteDigitos } from "./formatos";

// WhatsApp Business Platform (Cloud API da Meta): a Meta chama o webhook do sistema a cada mensagem.
// - GET: verificação do endereço (hub.mode, hub.verify_token, hub.challenge).
// - POST: mensagens, assinadas com X-Hub-Signature-256 (HMAC SHA-256 do corpo com o App Secret).

export function verificarAssinatura(corpo: string, cabecalho: string | null, segredo: string): boolean {
  if (!cabecalho?.startsWith("sha256=")) return false;
  const esperado = createHmac("sha256", segredo).update(corpo, "utf8").digest("hex");
  const recebido = cabecalho.slice(7);
  if (recebido.length !== esperado.length) return false;
  return timingSafeEqual(Buffer.from(recebido, "hex"), Buffer.from(esperado, "hex"));
}

type Json = Record<string, unknown>;
const obj = (v: unknown): Json => (v && typeof v === "object" ? (v as Json) : {});
const lista = (v: unknown): unknown[] => (Array.isArray(v) ? v : []);

const ROTULO_MIDIA: Record<string, string> = {
  image: "Imagem",
  audio: "Áudio",
  video: "Vídeo",
  document: "Documento",
  sticker: "Figurinha",
  location: "Localização",
  contacts: "Contato",
};

export type MensagemRecebida = {
  waId: string;
  telefone: string;
  nomeContato: string | null;
  tipo: string;
  texto: string;
  midiaId: string | null;
  recebidaEm: Date;
};

/** Extrai as mensagens do corpo enviado pela Meta (ignora avisos de entrega e leitura). */
export function extrairMensagens(payload: unknown): MensagemRecebida[] {
  const saida: MensagemRecebida[] = [];
  for (const entrada of lista(obj(payload).entry)) {
    for (const mudanca of lista(obj(entrada).changes)) {
      const valor = obj(obj(mudanca).value);
      const nomes = new Map(
        lista(valor.contacts).map((c) => [String(obj(c).wa_id ?? ""), String(obj(obj(c).profile).name ?? "")]),
      );
      for (const m of lista(valor.messages)) {
        const msg = obj(m);
        const tipo = String(msg.type ?? "text");
        const telefone = somenteDigitos(String(msg.from ?? ""));
        if (!msg.id || !telefone) continue;
        const midia = obj(msg[tipo]);
        let texto = "";
        if (tipo === "text") texto = String(obj(msg.text).body ?? "");
        else if (tipo === "button") texto = String(obj(msg.button).text ?? "");
        else if (tipo === "interactive") {
          const i = obj(msg.interactive);
          texto = String(obj(i.button_reply).title ?? obj(i.list_reply).title ?? "");
        } else if (tipo === "location") {
          texto = `Localização: ${midia.latitude}, ${midia.longitude}${midia.name ? ` (${midia.name})` : ""}`;
        } else {
          const rotulo = ROTULO_MIDIA[tipo] ?? `Mensagem (${tipo})`;
          const legenda = [midia.filename, midia.caption].filter(Boolean).join(" · ");
          texto = `[${rotulo} recebido${legenda ? `: ${legenda}` : ""}]`;
        }
        const ts = Number(msg.timestamp);
        saida.push({
          waId: String(msg.id),
          telefone,
          nomeContato: nomes.get(String(msg.from)) || null,
          tipo,
          texto: texto || "[mensagem sem texto]",
          midiaId: typeof midia.id === "string" ? midia.id : null,
          recebidaEm: Number.isFinite(ts) && ts > 0 ? new Date(ts * 1000) : new Date(),
        });
      }
    }
  }
  return saida;
}

/** Compara telefones pelos últimos 10 dígitos (DDD + número), ignorando +55 e o nono dígito. */
export function mesmoTelefone(a: string | null | undefined, b: string | null | undefined): boolean {
  const chave = (t: string) => {
    let d = somenteDigitos(t);
    if (d.length > 11 && d.startsWith("55")) d = d.slice(2);
    // Celular com nono dígito (11 dígitos): DDD + 8 últimos.
    if (d.length === 11 && d[2] === "9") d = d.slice(0, 2) + d.slice(3);
    return d.slice(-10);
  };
  if (!a || !b) return false;
  const ca = chave(a);
  return ca.length >= 10 && ca === chave(b);
}

/** Acha o cliente (e seu processo ativo mais recente) ou o atendimento pelo telefone. */
export async function encontrarContato(telefone: string) {
  const clientes = await db.cliente.findMany({ where: { telefone: { not: null } }, select: { id: true, telefone: true } });
  const cliente = clientes.find((c) => mesmoTelefone(c.telefone, telefone));
  if (cliente) {
    const processo = await db.processo.findFirst({
      where: { status: "ATIVO", clientes: { some: { clienteId: cliente.id } } },
      orderBy: { atualizadoEm: "desc" },
      select: { id: true },
    });
    return { clienteId: cliente.id, processoId: processo?.id ?? null, atendimentoId: null };
  }
  const atendimentos = await db.atendimento.findMany({
    where: { telefone: { not: null }, etapa: { notIn: ["FECHADO", "PERDIDO"] } },
    select: { id: true, telefone: true },
    orderBy: { criadoEm: "desc" },
  });
  const atendimento = atendimentos.find((a) => mesmoTelefone(a.telefone, telefone));
  return { clienteId: null, processoId: null, atendimentoId: atendimento?.id ?? null };
}

/**
 * Grava as mensagens novas, já ligadas ao cliente ou atendimento.
 * Devolve quantas eram novas e quais têm arquivo a baixar (e, se áudio, a degravar).
 */
export async function registrarMensagens(payload: unknown) {
  let novas = 0;
  const comMidia: string[] = [];
  for (const m of extrairMensagens(payload)) {
    if (await db.mensagemWhatsapp.findUnique({ where: { waId: m.waId }, select: { id: true } })) continue;
    const criada = await db.mensagemWhatsapp.create({
      data: { ...m, ...(m.tipo === "audio" && { transcricaoStatus: "PENDENTE" }), ...(await encontrarContato(m.telefone)) },
    });
    if (m.midiaId) comMidia.push(criada.id);
    novas++;
  }
  return { novas, comMidia };
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

/** Sugere a data citada na mensagem ("15/12", "15/12/2026", "amanhã", "hoje", "15 de dezembro"). Formato AAAA-MM-DD. */
export function sugerirData(texto: string, base: Date): string | null {
  const t = texto.toLowerCase();
  const fmt = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d);
  const [ab, mb, db_] = fmt(base).split("-").map(Number);
  const montar = (dia: number, mes: number, ano?: number) => {
    if (dia < 1 || dia > 31 || mes < 1 || mes > 12) return null;
    let a = ano ? (ano < 100 ? 2000 + ano : ano) : ab;
    // Sem ano e já passou: entende como o próximo ano.
    if (!ano && (mes < mb || (mes === mb && dia < db_))) a++;
    const d = new Date(Date.UTC(a, mes - 1, dia));
    return d.getUTCDate() === dia ? `${a}-${String(mes).padStart(2, "0")}-${String(dia).padStart(2, "0")}` : null;
  };
  const num = t.match(/\b(\d{1,2})\/(\d{1,2})(?:\/(\d{2,4}))?\b/);
  if (num) return montar(+num[1], +num[2], num[3] ? +num[3] : undefined);
  const ext = t.match(new RegExp(`\\b(\\d{1,2}) de (${MESES.join("|")})(?: de (\\d{4}))?`));
  if (ext) return montar(+ext[1], MESES.indexOf(ext[2]) + 1, ext[3] ? +ext[3] : undefined);
  if (/\bamanh[ãa](?![a-zà-ú])/.test(t)) return fmt(new Date(base.getTime() + 864e5));
  if (/\bhoje\b/.test(t)) return fmt(base);
  return null;
}
