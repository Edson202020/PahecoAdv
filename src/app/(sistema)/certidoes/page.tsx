import Link from "next/link";
import { db } from "@/lib/db";
import { exigirPagina } from "@/lib/auth";
import { formatarData, mascararCpfCnpj } from "@/lib/formatos";

export default async function PaginaCertidoes({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  await exigirPagina("certidoes:solicitar");
  const { q = "" } = await searchParams;
  const busca = q.trim();
  const pedidos = await db.pedidoCertidao.findMany({
    where: busca ? { OR: [{ nome: { contains: busca, mode: "insensitive" } }, { cpfCnpj: { contains: busca.replace(/\D/g, "") || busca } }] } : {},
    orderBy: { criadoEm: "desc" },
    take: 200,
    include: { itens: { select: { status: true } }, solicitante: { select: { nome: true } } },
  });
  return (
    <div className="max-w-5xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">Pedidos de certidões</h1>
          <p className="text-sm text-slate-500">Monte a pesquisa a partir da ficha do cliente e acompanhe cada certidão até a emissão.</p>
        </div>
        <Link href="/certidoes/novo" className="botao">Novo pedido</Link>
      </div>
      <form className="flex gap-2">
        <input name="q" defaultValue={busca} placeholder="Buscar por nome, CPF ou CNPJ" className="campo max-w-md" />
        <button className="botao-secundario">Buscar</button>
      </form>
      <div className="cartao overflow-x-auto p-0">
        <table className="tabela">
          <thead><tr><th>Pesquisado</th><th>Pedido em</th><th>Andamento</th><th className="hidden md:table-cell">Solicitante</th></tr></thead>
          <tbody>
            {pedidos.map((p) => {
              const prontas = p.itens.filter((i) => ["NEGATIVA", "POSITIVA", "INDISPONIVEL"].includes(i.status)).length;
              const positivas = p.itens.filter((i) => i.status === "POSITIVA").length;
              return (
                <tr key={p.id}>
                  <td><Link href={`/certidoes/${p.id}`} className="link">{p.nome}</Link><span className="block text-xs text-slate-500">{mascararCpfCnpj(p.cpfCnpj)}</span></td>
                  <td>{formatarData(p.criadoEm)}</td>
                  <td>
                    {prontas}/{p.itens.length} concluídas
                    {positivas > 0 && <span className="ml-2 rounded bg-amber-100 px-1.5 text-xs font-semibold text-amber-800">{positivas} positiva(s)</span>}
                  </td>
                  <td className="hidden md:table-cell">{p.solicitante.nome}</td>
                </tr>
              );
            })}
            {pedidos.length === 0 && <tr><td colSpan={4} className="py-6 text-center text-slate-500">Nenhum pedido ainda.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
