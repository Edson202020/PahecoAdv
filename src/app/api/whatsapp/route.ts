import { NextResponse, after } from "next/server";
import { registrarMensagens, verificarAssinatura } from "@/lib/whatsapp";
import { processarMidia } from "@/lib/whatsapp-midia";

export const maxDuration = 300;

// Webhook do WhatsApp Business (Cloud API da Meta). Endereço a cadastrar na Meta:
// https://<seu-domínio>/api/whatsapp, com o token de verificação igual a WHATSAPP_VERIFY_TOKEN.

export async function GET(request: Request) {
  const q = new URL(request.url).searchParams;
  const token = process.env.WHATSAPP_VERIFY_TOKEN;
  if (token && q.get("hub.mode") === "subscribe" && q.get("hub.verify_token") === token) {
    return new Response(q.get("hub.challenge") ?? "", { status: 200 });
  }
  return new Response("não autorizado", { status: 403 });
}

export async function POST(request: Request) {
  const segredo = process.env.WHATSAPP_APP_SECRET;
  if (!segredo) return NextResponse.json({ erro: "WHATSAPP_APP_SECRET não configurado" }, { status: 503 });
  const corpo = await request.text();
  if (!verificarAssinatura(corpo, request.headers.get("x-hub-signature-256"), segredo)) {
    return NextResponse.json({ erro: "assinatura inválida" }, { status: 401 });
  }
  let payload: unknown;
  try {
    payload = JSON.parse(corpo);
  } catch {
    return NextResponse.json({ erro: "corpo inválido" }, { status: 400 });
  }
  const { novas, comMidia } = await registrarMensagens(payload);
  // A Meta espera 200 rápido; se não receber, reenvia a mesma mensagem (o waId evita duplicar).
  // Download dos arquivos e degravação dos áudios rodam depois da resposta.
  if (comMidia.length) after(async () => { for (const id of comMidia) await processarMidia(id); });
  return NextResponse.json({ novas });
}
