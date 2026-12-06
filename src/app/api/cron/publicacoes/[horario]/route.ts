import { NextResponse } from "next/server";
import { executarConsultas } from "@/lib/rotina-publicacoes";

// Consultas automáticas de publicações (DJEN e AASP), chamadas pelo agendador às 6h, 11h e 15h
// de Brasília, com Authorization: Bearer <CRON_SECRET>. O trecho final do endereço (06, 11, 15)
// só identifica o horário no registro de consultas.
export const maxDuration = 300;

async function executar(request: Request, { params }: { params: Promise<{ horario: string }> }) {
  const segredo = process.env.CRON_SECRET;
  if (!segredo || request.headers.get("authorization") !== `Bearer ${segredo}`) {
    return NextResponse.json({ erro: "não autorizado" }, { status: 401 });
  }
  const { horario } = await params;
  const rotulo = /^\d{1,2}$/.test(horario) ? `${horario.padStart(2, "0")}:00` : null;
  return NextResponse.json(await executarConsultas(rotulo));
}

export { executar as GET, executar as POST };
