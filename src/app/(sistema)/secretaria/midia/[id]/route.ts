import { db } from "@/lib/db";
import { usuarioAtual } from "@/lib/auth";
import { pode } from "@/lib/permissoes";

// Serve a cópia do arquivo recebido pelo WhatsApp (áudio, foto, documento) a quem pode ver a pasta.
export async function GET(_: Request, { params }: { params: Promise<{ id: string }> }) {
  const usuario = await usuarioAtual();
  if (!pode(usuario.perfil, "secretaria:usar") && !pode(usuario.perfil, "clientes:editar")) {
    return new Response("não autorizado", { status: 403 });
  }
  const { id } = await params;
  const m = await db.mensagemWhatsapp.findUnique({ where: { id }, select: { midiaDados: true, midiaTipo: true, tipo: true } });
  if (!m?.midiaDados) return new Response("arquivo não disponível", { status: 404 });
  return new Response(Buffer.from(m.midiaDados), {
    headers: {
      "content-type": m.midiaTipo ?? "application/octet-stream",
      "cache-control": "private, max-age=3600",
      "content-disposition": `inline; filename="whatsapp-${id}"`,
    },
  });
}
