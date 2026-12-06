import Link from "next/link";
import { redirect } from "next/navigation";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { usuarioAtual } from "@/lib/auth";
import { pode } from "@/lib/permissoes";
import { formatarData, formatarMoeda } from "@/lib/formatos";
import { STATUS_CALCULO, totalizar } from "@/lib/calculo-honorarios";

export default async function PaginaHonorarios({ searchParams }: { searchParams: Promise<{ status?: string; q?: string }> }) {
  const usuario = await usuarioAtual();
  if (!pode(usuario.perfil, "financeiro:ver")) redirect("/");
  const { status = "", q = "" } = await searchParams;
  const busca = q.trim();
  const filtro: Prisma.CalculoHonorariosWhereInput = {
    ...(status && { status: status as never }),
    ...(busca && {
      OR: [
        { titulo: { contains: busca, mode: "insensitive" } },
        { cliente: { nome: { contains: busca, mode: "insensitive" } } },
        { processo: { titulo: { contains: busca, mode: "insensitive" } } },
        { consultivo: { titulo: { contains: busca, mode: "insensitive" } } },
      ],
    }),
  };
  const calculos = await db.calculoHonorarios.findMany({
    where: filtro,
    orderBy: { atualizadoEm: "desc" },
    take: 200,
    include: {
      itens: true,
      cliente: { select: { id: true, nome: true } },
      processo: { select: { id: true, titulo: true } },
      consultivo: { select: { id: true, titulo: true } },
    },
  });

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Cálculo de honorários</h1>
        <Link href="/honorarios/novo" className="botao">Novo cálculo</Link>
      </div>
      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={busca} placeholder="Título, cliente, processo ou caso" className="campo max-w-sm" />
        <select name="status" defaultValue={status} className="campo w-auto">
          <option value="">Todas as situações</option>
          {Object.entries(STATUS_CALCULO).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
        </select>
        <button className="botao-secundario">Filtrar</button>
      </form>
      <div className="cartao overflow-x-auto p-0">
        <table className="tabela">
          <thead><tr><th>Cálculo</th><th>Cliente</th><th className="hidden md:table-cell">Pasta</th><th className="text-right">Total</th><th>Situação</th></tr></thead>
          <tbody>
            {calculos.map((c) => (
              <tr key={c.id}>
                <td><Link href={`/honorarios/${c.id}`} className="link">{c.titulo}</Link></td>
                <td>{c.cliente.nome}</td>
                <td className="hidden md:table-cell">{c.processo?.titulo ?? (c.consultivo ? `Consultivo: ${c.consultivo.titulo}` : "só o cliente")}</td>
                <td className="text-right">{formatarMoeda(totalizar(c.itens, c.desconto).total)}</td>
                <td>{STATUS_CALCULO[c.status]}{c.status === "APROVADO" && <span className="block text-xs text-slate-500">{formatarData(c.aprovadoEm)} · {c.aprovadoPor}</span>}</td>
              </tr>
            ))}
            {calculos.length === 0 && <tr><td colSpan={5} className="py-6 text-center text-slate-500">Nenhum cálculo encontrado.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
