import { db } from "@/lib/db";
import { usuarioAtual } from "@/lib/auth";
import { pode } from "@/lib/permissoes";
import { AREAS } from "@/lib/rotulos";
import { NOME_ETAPA } from "@/lib/atendimentos";
import { formatarMoeda, hojeSP } from "@/lib/formatos";
import { BotaoImprimir } from "./BotaoImprimir";

const MESES = ["jan", "fev", "mar", "abr", "mai", "jun", "jul", "ago", "set", "out", "nov", "dez"];

export default async function PaginaRelatorios() {
  const usuario = await usuarioAtual();
  const verFinanceiro = pode(usuario.perfil, "financeiro:ver");
  const hoje = new Date(`${hojeSP()}T00:00:00Z`);
  const em7 = new Date(hoje.getTime() + 8 * 864e5);
  const em30 = new Date(hoje.getTime() + 31 * 864e5);
  const inicioMes = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth(), 1));
  const seisMeses = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() - 5, 1));

  const [usuarios, prazosAbertos, cumpridosMes, porArea, porResponsavel, novosMes, pubs, funil, pagos] = await Promise.all([
    db.usuario.findMany({ where: { ativo: true }, select: { id: true, nome: true }, orderBy: { nome: "asc" } }),
    db.compromisso.findMany({
      where: { status: "PENDENTE", tipo: { in: ["PRAZO", "AUDIENCIA"] }, inicio: { lt: em30 } },
      select: { responsavelId: true, inicio: true, confirmado: true, tipo: true },
    }),
    db.compromisso.groupBy({ by: ["responsavelId"], where: { status: "CONCLUIDO", concluidoEm: { gte: inicioMes } }, _count: true }),
    db.processo.groupBy({ by: ["area"], where: { status: "ATIVO" }, _count: true }),
    db.processo.groupBy({ by: ["responsavelId"], where: { status: "ATIVO" }, _count: true }),
    db.processo.count({ where: { criadoEm: { gte: inicioMes } } }),
    db.publicacao.groupBy({ by: ["responsavelId"], where: { tratada: false, descartada: false, excluidaEm: null }, _count: true }),
    db.atendimento.groupBy({ by: ["etapa"], where: { data: { gte: seisMeses } }, _count: true }),
    verFinanceiro
      ? db.lancamento.findMany({ where: { status: "PAGO", pagamento: { gte: seisMeses } }, select: { tipo: true, valor: true, pagamento: true } })
      : Promise.resolve([]),
  ]);

  const nome = (id: string | null) => (id ? usuarios.find((u) => u.id === id)?.nome ?? "Usuário inativo" : "Sem responsável");
  const linhasPrazo = usuarios
    .map((u) => {
      const meus = prazosAbertos.filter((c) => c.responsavelId === u.id);
      return {
        nome: u.nome,
        atrasados: meus.filter((c) => c.inicio < hoje).length,
        semana: meus.filter((c) => c.inicio >= hoje && c.inicio < em7).length,
        mes: meus.filter((c) => c.inicio >= hoje).length,
        aConfirmar: meus.filter((c) => c.tipo === "PRAZO" && !c.confirmado).length,
        cumpridos: cumpridosMes.find((x) => x.responsavelId === u.id)?._count ?? 0,
      };
    })
    .filter((l) => l.atrasados + l.mes + l.aConfirmar + l.cumpridos > 0);
  const totalAtivos = porArea.reduce((a, x) => a + x._count, 0);
  const meses = Array.from({ length: 6 }, (_, i) => {
    const d = new Date(Date.UTC(hoje.getUTCFullYear(), hoje.getUTCMonth() - 5 + i, 1));
    const chave = d.toISOString().slice(0, 7);
    const doMes = pagos.filter((l) => l.pagamento?.toISOString().slice(0, 7) === chave);
    const soma = (t: string) => doMes.filter((l) => l.tipo === t).reduce((a, l) => a + Number(l.valor), 0);
    return { rotulo: `${MESES[d.getUTCMonth()]}/${String(d.getUTCFullYear()).slice(2)}`, receitas: soma("RECEITA"), despesas: soma("DESPESA") };
  });
  const maior = Math.max(1, ...meses.flatMap((m) => [m.receitas, m.despesas]));
  const fechados = funil.find((f) => f.etapa === "FECHADO")?._count ?? 0;
  const perdidos = funil.find((f) => f.etapa === "PERDIDO")?._count ?? 0;

  return (
    <div className="max-w-6xl space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">Relatórios</h1>
          <p className="text-sm text-slate-500">Situação do escritório em {new Date(hoje).toLocaleDateString("pt-BR", { timeZone: "UTC" })}.</p>
        </div>
        <BotaoImprimir />
      </div>

      <section className="cartao overflow-x-auto">
        <h2 className="mb-2 font-semibold">Prazos e audiências por responsável</h2>
        <table className="tabela">
          <thead><tr><th>Responsável</th><th className="text-right">Atrasados</th><th className="text-right">Próximos 7 dias</th><th className="text-right">Próximos 30 dias</th><th className="text-right">Prazos a confirmar</th><th className="text-right">Concluídos no mês</th></tr></thead>
          <tbody>
            {linhasPrazo.map((l) => (
              <tr key={l.nome}>
                <td>{l.nome}</td>
                <td className={`text-right ${l.atrasados ? "font-semibold text-red-700" : ""}`}>{l.atrasados}</td>
                <td className="text-right">{l.semana}</td>
                <td className="text-right">{l.mes}</td>
                <td className={`text-right ${l.aConfirmar ? "text-amber-700" : ""}`}>{l.aConfirmar}</td>
                <td className="text-right">{l.cumpridos}</td>
              </tr>
            ))}
            {linhasPrazo.length === 0 && <tr><td colSpan={6} className="py-4 text-center text-slate-500">Nenhum prazo ou audiência em aberto.</td></tr>}
          </tbody>
        </table>
      </section>

      <div className="grid gap-4 md:grid-cols-2">
        <section className="cartao">
          <h2 className="mb-2 font-semibold">Processos ativos por área ({totalAtivos})</h2>
          <ul className="space-y-1.5 text-sm">
            {porArea.sort((a, b) => b._count - a._count).map((x) => (
              <li key={x.area}>
                <div className="flex justify-between"><span>{AREAS[x.area]}</span><span className="font-medium">{x._count}</span></div>
                <div className="h-1.5 rounded bg-slate-100"><div className="h-full rounded bg-marca-600" style={{ width: `${(x._count / Math.max(1, totalAtivos)) * 100}%` }} /></div>
              </li>
            ))}
          </ul>
          <p className="mt-3 text-sm text-slate-500">{novosMes} processo(s) ou caso(s) cadastrados neste mês.</p>
        </section>
        <section className="cartao">
          <h2 className="mb-2 font-semibold">Carteira por responsável</h2>
          <div className="overflow-x-auto"><table className="tabela">
            <thead><tr><th>Responsável</th><th className="text-right">Processos ativos</th><th className="text-right">Publicações a tratar</th></tr></thead>
            <tbody>
              {[...new Set([...porResponsavel.map((x) => x.responsavelId), ...pubs.map((x) => x.responsavelId)])].map((id) => (
                <tr key={id ?? "sem"}>
                  <td>{nome(id)}</td>
                  <td className="text-right">{porResponsavel.find((x) => x.responsavelId === id)?._count ?? 0}</td>
                  <td className="text-right">{pubs.find((x) => x.responsavelId === id)?._count ?? 0}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        </section>
      </div>

      <section className="cartao">
        <h2 className="mb-2 font-semibold">Atendimentos dos últimos 6 meses</h2>
        <div className="flex flex-wrap gap-3 text-sm">
          {(["NOVO", "TRIAGEM", "REUNIAO", "PROPOSTA", "FECHADO", "PERDIDO"] as const).map((e) => (
            <div key={e} className="min-w-32 rounded border border-slate-200 px-3 py-2">
              <p className="text-xs text-slate-500">{NOME_ETAPA[e]}</p>
              <p className="text-xl font-semibold">{funil.find((f) => f.etapa === e)?._count ?? 0}</p>
            </div>
          ))}
        </div>
        {fechados + perdidos > 0 && <p className="mt-2 text-sm">Conversão: <b>{Math.round((fechados / (fechados + perdidos)) * 100)}%</b> dos atendimentos encerrados viraram contrato.</p>}
      </section>

      {verFinanceiro && (
        <section className="cartao">
          <h2 className="mb-3 font-semibold">Recebido e pago nos últimos 6 meses</h2>
          <div className="space-y-2 text-sm">
            {meses.map((m) => (
              <div key={m.rotulo} className="grid grid-cols-[60px_1fr_120px] items-center gap-2">
                <span className="text-slate-500">{m.rotulo}</span>
                <div className="space-y-0.5">
                  <div className="h-2.5 rounded bg-green-600" style={{ width: `${(m.receitas / maior) * 100}%` }} title={`Recebido ${formatarMoeda(m.receitas)}`} />
                  <div className="h-2.5 rounded bg-red-400" style={{ width: `${(m.despesas / maior) * 100}%` }} title={`Pago ${formatarMoeda(m.despesas)}`} />
                </div>
                <span className={`text-right font-medium ${m.receitas - m.despesas < 0 ? "text-red-700" : "text-green-700"}`}>{formatarMoeda(m.receitas - m.despesas)}</span>
              </div>
            ))}
          </div>
          <p className="mt-2 text-xs text-slate-500"><span className="text-green-700">■</span> recebido · <span className="text-red-500">■</span> pago · à direita, o resultado do mês. Só entram lançamentos baixados como pagos.</p>
        </section>
      )}
    </div>
  );
}
