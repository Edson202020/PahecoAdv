import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { usuarioAtual } from "@/lib/auth";
import { pode } from "@/lib/permissoes";
import { formatarData, hojeSP } from "@/lib/formatos";
import { STATUS_CONSULTIVO, formatarHoras } from "@/lib/consultivo";

const ABERTOS = ["ABERTO", "EM_ANDAMENTO", "AGUARDANDO_CLIENTE"] as const;

export default async function PaginaConsultivo({
  searchParams,
}: {
  searchParams: Promise<{ q?: string; status?: string; meus?: string }>;
}) {
  const usuario = await usuarioAtual();
  const { q = "", status = "abertos", meus = "" } = await searchParams;
  const busca = q.trim();
  const filtro: Prisma.ConsultivoWhereInput = {
    ...(status === "abertos" ? { status: { in: [...ABERTOS] } } : status ? { status: status as never } : {}),
    ...(meus && { responsavelId: usuario.id }),
    ...(busca && {
      OR: [
        { titulo: { contains: busca, mode: "insensitive" } },
        { tipoServico: { contains: busca, mode: "insensitive" } },
        { pasta: { contains: busca, mode: "insensitive" } },
        { cliente: { nome: { contains: busca, mode: "insensitive" } } },
      ],
    }),
  };
  const casos = await db.consultivo.findMany({
    where: filtro,
    orderBy: [{ prazoEntrega: { sort: "asc", nulls: "last" } }, { atualizadoEm: "desc" }],
    take: 200,
    include: { cliente: { select: { id: true, nome: true } }, responsavel: { select: { nome: true } } },
  });
  const horas = await db.apontamento.groupBy({
    by: ["consultivoId"],
    where: { consultivoId: { in: casos.map((c) => c.id) } },
    _sum: { minutos: true },
  });
  const minutos = new Map(horas.map((h) => [h.consultivoId, h._sum.minutos ?? 0]));
  const hoje = hojeSP();

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Consultivo</h1>
        {pode(usuario.perfil, "processos:editar_proprios") && <Link href="/consultivo/novo" className="botao">Novo caso consultivo</Link>}
      </div>
      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={busca} placeholder="Caso, cliente, tipo de serviço ou pasta" className="campo max-w-sm" />
        <select name="status" defaultValue={status} className="campo w-auto">
          <option value="abertos">Em aberto</option>
          <option value="">Todas as situações</option>
          {Object.entries(STATUS_CONSULTIVO).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
        </select>
        <label className="flex items-center gap-1 text-sm">
          <input type="checkbox" name="meus" value="1" defaultChecked={!!meus} /> Só os meus
        </label>
        <button className="botao-secundario">Filtrar</button>
      </form>
      <div className="cartao overflow-x-auto p-0">
        <table className="tabela">
          <thead>
            <tr><th>Caso ou demanda</th><th>Cliente</th><th className="hidden md:table-cell">Serviço</th><th>Entrega</th><th className="hidden md:table-cell">Horas</th><th>Responsável</th><th>Situação</th></tr>
          </thead>
          <tbody>
            {casos.map((c) => {
              const atrasado = c.prazoEntrega && ABERTOS.includes(c.status as never) && c.prazoEntrega.toISOString().slice(0, 10) < hoje;
              return (
                <tr key={c.id}>
                  <td><Link href={`/consultivo/${c.id}`} className="link">{c.titulo}</Link></td>
                  <td><Link href={`/clientes/${c.cliente.id}`} className="link">{c.cliente.nome}</Link></td>
                  <td className="hidden md:table-cell">{c.tipoServico}</td>
                  <td className={atrasado ? "font-medium text-red-700" : ""}>{formatarData(c.prazoEntrega) || "sem prazo"}</td>
                  <td className="hidden md:table-cell">{formatarHoras(minutos.get(c.id) ?? 0)}</td>
                  <td>{c.responsavel.nome}</td>
                  <td>{STATUS_CONSULTIVO[c.status]}</td>
                </tr>
              );
            })}
            {casos.length === 0 && (
              <tr><td colSpan={7} className="py-6 text-center text-slate-500">Nenhum caso consultivo encontrado.</td></tr>
            )}
          </tbody>
        </table>
      </div>
    </div>
  );
}
