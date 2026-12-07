import Link from "next/link";
import { db } from "@/lib/db";
import { exigirPagina } from "@/lib/auth";
import { simularLeilao } from "@/lib/leilao";
import { formatarDataHora, formatarMoeda } from "@/lib/formatos";
import { STATUS_LEILAO } from "./rotulos";

const ENCERRADOS = ["ARREMATADO", "VENDIDO", "DESCARTADO"] as const;

export default async function PaginaLeiloes({ searchParams }: { searchParams: Promise<{ todos?: string }> }) {
  await exigirPagina("leiloes:gerenciar");
  const { todos = "" } = await searchParams;
  const leiloes = await db.leilao.findMany({
    where: todos ? {} : { status: { notIn: [...ENCERRADOS] } },
    orderBy: [{ data1: "asc" }, { criadoEm: "desc" }],
    include: { responsavel: { select: { nome: true } }, cliente: { select: { nome: true } } },
  });
  const agora = new Date();
  const em7 = new Date(agora.getTime() + 7 * 864e5);
  const proxima = (l: (typeof leiloes)[number]) => [l.data1, l.data2].filter((d): d is Date => !!d && d >= agora).sort((a, b) => +a - +b)[0];
  const avisos = leiloes
    .filter((l) => !ENCERRADOS.includes(l.status as never))
    .flatMap((l) => [["1º leilão", l.data1], ["2º leilão", l.data2]].filter(([, d]) => d && d >= agora && d <= em7).map(([r, d]) => ({ l, rotulo: r as string, data: d as Date })));
  const dias = (d: Date) => Math.ceil((+d - +agora) / 864e5);

  return (
    <div className="max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">Leilões</h1>
          <p className="text-sm text-slate-500">Leiloeiro, imóvel, datas do edital e projeção de resultado de cada arrematação.</p>
        </div>
        <Link href="/leiloes/novo" className="botao">Novo leilão</Link>
      </div>

      {avisos.length > 0 && (
        <section className="cartao border-red-200 bg-red-50">
          <h2 className="mb-2 font-semibold text-red-800">Leilões nos próximos 7 dias</h2>
          <ul className="space-y-1 text-sm">
            {avisos.map((a) => (
              <li key={a.l.id + a.rotulo}>
                <span className="mr-2 rounded bg-red-700 px-1.5 text-xs font-semibold text-white">D-{dias(a.data)}</span>
                <b>{a.rotulo}</b> em {formatarDataHora(a.data)}: <Link href={`/leiloes/${a.l.id}`} className="link">{a.l.titulo}</Link>
              </li>
            ))}
          </ul>
        </section>
      )}

      <form className="flex items-center gap-2 text-sm">
        <label className="flex items-center gap-1"><input type="checkbox" name="todos" value="1" defaultChecked={!!todos} /> Mostrar arrematados, vendidos e descartados</label>
        <button className="botao-secundario">Filtrar</button>
      </form>

      <div className="cartao overflow-x-auto p-0">
        <table className="tabela">
          <thead>
            <tr><th>Leilão</th><th>Situação</th><th>Próxima data</th><th className="text-right">Lance</th><th className="text-right">Retorno líquido</th><th className="hidden md:table-cell">Responsável</th></tr>
          </thead>
          <tbody>
            {leiloes.map((l) => {
              const prox = proxima(l);
              const lance = Number(l.lance ?? 0);
              const venda = Number(l.vendaPrevista ?? 0);
              const r = lance && venda
                ? simularLeilao({
                    lance, vendaPrevista: venda,
                    comissaoPct: +l.comissaoPct, itbiPct: +l.itbiPct, registroPct: +l.registroPct, imissaoPct: +l.imissaoPct,
                    manutencaoMensal: +l.manutencaoMensal, manutencaoMeses: l.manutencaoMeses, despesaVendaPct: +l.despesaVendaPct,
                    irModo: l.irModo as "PF", irPct: +l.irPct,
                  })
                : null;
              return (
                <tr key={l.id}>
                  <td>
                    <Link href={`/leiloes/${l.id}`} className="link">{l.titulo}</Link>
                    <span className="block text-xs text-slate-500">
                      {[l.direitos ? "Direitos" : "Propriedade", l.tipoImovel, l.cidade && `${l.cidade}/${l.uf ?? ""}`, l.cliente?.nome].filter(Boolean).join(" · ")}
                    </span>
                  </td>
                  <td>{STATUS_LEILAO[l.status]}</td>
                  <td className="whitespace-nowrap">{prox ? formatarDataHora(prox) : <span className="text-slate-500">sem data futura</span>}</td>
                  <td className="whitespace-nowrap text-right">{lance ? formatarMoeda(lance) : "-"}</td>
                  <td className={`whitespace-nowrap text-right font-medium ${r && r.lucroLiquido < 0 ? "text-red-700" : "text-green-700"}`}>
                    {r ? `${r.retornoPct.toLocaleString("pt-BR")}%` : "-"}
                  </td>
                  <td className="hidden md:table-cell">{l.responsavel.nome}</td>
                </tr>
              );
            })}
            {leiloes.length === 0 && <tr><td colSpan={6} className="py-6 text-center text-slate-500">Nenhum leilão cadastrado.</td></tr>}
          </tbody>
        </table>
      </div>
    </div>
  );
}
