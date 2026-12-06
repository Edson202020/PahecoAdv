import { Timbrado } from "@/components/Timbrado";
import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { usuarioAtual } from "@/lib/auth";
import { TIPOS_COMPROMISSO } from "@/lib/rotulos";
import { formatarData, formatarMoeda, formatarQuando, hojeSP } from "@/lib/formatos";
import { STATUS_CONSULTIVO, formatarHoras, resumirTimesheet } from "@/lib/consultivo";
import { Imprimir } from "./Imprimir";

/** Relatório para o cliente: só o que foi marcado como compartilhado, horas e despesas reembolsáveis. */
export default async function RelatorioCliente({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  await usuarioAtual();
  const caso = await db.consultivo.findUnique({
    where: { id },
    include: {
      cliente: { select: { nome: true } },
      responsavel: { select: { nome: true, oab: true } },
      etapas: { orderBy: { ordem: "asc" } },
      compromissos: { where: { compartilhadoCliente: true, status: { not: "CANCELADO" } }, orderBy: { inicio: "asc" } },
      apontamentos: { orderBy: { data: "asc" } },
      lancamentos: { where: { tipo: "DESPESA", reembolsavel: true, status: { not: "CANCELADO" } }, orderBy: { vencimento: "asc" } },
    },
  });
  if (!caso) notFound();
  // Lançamentos duplicados para o sócio aparecem uma vez só.
  const compromissos = [...new Map(caso.compromissos.map((c) => [`${c.tipo}|${c.titulo}|${c.inicio.toISOString()}`, c])).values()];
  const faturaveis = caso.apontamentos.filter((a) => a.faturavel);
  const ts = resumirTimesheet(caso.apontamentos);
  const totalDespesas = caso.lancamentos.reduce((s, l) => s + Number(l.valor), 0);

  return (
    <div className="max-w-3xl space-y-5 text-sm">
      <div className="flex flex-wrap items-center justify-between gap-2 print:hidden">
        <Link href={`/consultivo/${caso.id}`} className="link">Voltar ao caso</Link>
        <Imprimir />
      </div>
      <p className="rounded-md bg-amber-50 p-2 text-xs text-amber-800 print:hidden">
        Saem neste relatório só os prazos e compromissos marcados como compartilhados. Os internos não aparecem.
      </p>

      <Timbrado usuarioId={caso.responsavelId} onde="cabecalho" />
      <header className="space-y-1">
        <p className="text-xs uppercase tracking-wide text-slate-500">Pachecos Advogados Associados · Relatório de acompanhamento</p>
        <h1 className="text-xl font-semibold">{caso.titulo}</h1>
        <p>
          Cliente: <strong>{caso.cliente.nome}</strong> · Serviço: {caso.tipoServico} · Situação: <strong>{STATUS_CONSULTIVO[caso.status]}</strong>
        </p>
        <p>
          Responsável: {caso.responsavel.nome}{caso.responsavel.oab ? ` (OAB ${caso.responsavel.oab})` : ""} · Emitido em {formatarData(new Date(`${hojeSP()}T00:00:00Z`))}
          {caso.prazoEntrega && <> · Entrega prevista: <strong>{formatarData(caso.prazoEntrega)}</strong></>}
        </p>
      </header>

      <section>
        <h2 className="mb-1 font-semibold">Andamento</h2>
        <ul className="space-y-0.5">
          {caso.etapas.map((e) => (
            <li key={e.id}>{e.feita ? "☑" : "☐"} {e.descricao}{e.feita && e.feitaEm ? ` (${formatarData(e.feitaEm)})` : ""}</li>
          ))}
        </ul>
      </section>

      <section>
        <h2 className="mb-1 font-semibold">Prazos e compromissos</h2>
        {compromissos.length ? (
          <ul className="space-y-0.5">
            {compromissos.map((c) => (
              <li key={c.id}>
                <strong>{formatarQuando(c)}</strong> · {TIPOS_COMPROMISSO[c.tipo]}: {c.titulo}{c.status === "CONCLUIDO" ? " (concluído)" : ""}
              </li>
            ))}
          </ul>
        ) : (
          <p className="text-slate-500">Nenhum prazo compartilhado.</p>
        )}
      </section>

      {faturaveis.length > 0 && (
        <section>
          <h2 className="mb-1 font-semibold">Horas trabalhadas</h2>
          <table className="tabela">
            <thead><tr><th>Data</th><th>Atividade</th><th className="text-right">Horas</th></tr></thead>
            <tbody>
              {faturaveis.map((a) => (
                <tr key={a.id}><td>{formatarData(a.data)}</td><td>{a.atividade}</td><td className="text-right">{formatarHoras(a.minutos)}</td></tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-medium">
                <td colSpan={2}>Total{caso.cobranca === "POR_HORA" && caso.valorHora ? ` · valor da hora ${formatarMoeda(caso.valorHora)}` : ""}</td>
                <td className="text-right">{formatarHoras(ts.faturavel)}</td>
              </tr>
            </tfoot>
          </table>
        </section>
      )}

      {caso.lancamentos.length > 0 && (
        <section>
          <h2 className="mb-1 font-semibold">Custas e despesas reembolsáveis</h2>
          <table className="tabela">
            <thead><tr><th>Data</th><th>Despesa</th><th className="text-right">Valor</th></tr></thead>
            <tbody>
              {caso.lancamentos.map((l) => (
                <tr key={l.id}><td>{formatarData(l.vencimento)}</td><td>{l.subtipo}: {l.descricao}</td><td className="text-right">{formatarMoeda(l.valor)}</td></tr>
              ))}
            </tbody>
            <tfoot>
              <tr className="font-medium"><td colSpan={2}>Total</td><td className="text-right">{formatarMoeda(totalDespesas)}</td></tr>
            </tfoot>
          </table>
        </section>
      )}
      <Timbrado usuarioId={caso.responsavelId} onde="rodape" />
    </div>
  );
}
