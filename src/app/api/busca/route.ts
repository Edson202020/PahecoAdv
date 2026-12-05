import { NextResponse } from "next/server";
import { getServerSession } from "next-auth";
import { Prisma } from "@prisma/client";
import { authOptions } from "@/lib/auth";
import { db } from "@/lib/db";
import { somenteDigitos } from "@/lib/formatos";

// Busca usada pelos campos de cliente e processo dos formulários.
// Devolve no máximo 20 resultados, para as páginas não carregarem milhares de opções.
export async function GET(request: Request) {
  if (!(await getServerSession(authOptions))) return NextResponse.json({ erro: "não autenticado" }, { status: 401 });
  const params = new URL(request.url).searchParams;
  const tipo = params.get("tipo");
  const q = (params.get("q") ?? "").trim();
  const digitos = somenteDigitos(q);

  if (tipo === "clientes" || tipo === "contatos") {
    const where: Prisma.ClienteWhereInput = {
      ...(tipo === "clientes" && { ehCliente: true }),
      ...(q && {
        OR: [
          { nome: { contains: q, mode: "insensitive" } },
          ...(digitos.length >= 3 ? [{ cpfCnpj: { contains: digitos } }] : []),
        ],
      }),
    };
    const lista = await db.cliente.findMany({ where, select: { id: true, nome: true, ehCliente: true }, orderBy: { nome: "asc" }, take: 20 });
    return NextResponse.json(lista.map((c) => ({ id: c.id, rotulo: c.nome, detalhe: c.ehCliente ? null : "contato" })));
  }

  if (tipo === "processos") {
    const cliente = params.get("cliente");
    const where: Prisma.ProcessoWhereInput = {
      ...(params.get("ativos") === "1" && { status: { in: ["ATIVO", "SUSPENSO"] } }),
      ...(cliente && { clientes: { some: { clienteId: cliente } } }),
      ...(q && {
        OR: [
          { titulo: { contains: q, mode: "insensitive" } },
          { pasta: { contains: q, mode: "insensitive" } },
          ...(digitos.length >= 3 ? [{ numeroCnj: { contains: q.replace(/[^\d.-]/g, "") } }] : []),
        ],
      }),
    };
    const lista = await db.processo.findMany({
      where,
      select: {
        id: true,
        titulo: true,
        numeroCnj: true,
        clientes: { where: { ehCliente: true }, orderBy: { principal: "desc" }, take: 1, select: { cliente: { select: { id: true, nome: true } } } },
      },
      orderBy: { atualizadoEm: "desc" },
      take: 20,
    });
    return NextResponse.json(
      lista.map((p) => ({
        id: p.id,
        rotulo: p.titulo,
        detalhe: p.numeroCnj,
        clienteId: p.clientes[0]?.cliente.id ?? null,
        clienteNome: p.clientes[0]?.cliente.nome ?? null,
      })),
    );
  }
  return NextResponse.json({ erro: "tipo inválido" }, { status: 400 });
}
