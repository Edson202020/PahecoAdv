"use client";

import { useState } from "react";
import { lerNumero, simularLeilao, type PremissasLeilao } from "@/lib/leilao";
import { formatarMoeda } from "@/lib/formatos";

export type ValoresSimulacao = Record<
  "lance" | "comissaoPct" | "itbiPct" | "registroPct" | "imissaoPct" | "manutencaoMensal" | "manutencaoMeses" | "vendaPrevista" | "despesaVendaPct" | "irPct",
  string
> & { irModo: PremissasLeilao["irModo"] };

const pct = (v: number) => `${v.toLocaleString("pt-BR", { maximumFractionDigits: 2 })}%`;

/** Campos das premissas, com a projeção recalculada enquanto o usuário digita. */
export function Simulador({ inicial, ocupado }: { inicial: ValoresSimulacao; ocupado: boolean }) {
  const [v, setV] = useState(inicial);
  const n = (k: keyof ValoresSimulacao) => lerNumero(v[k]) ?? 0;
  const r = simularLeilao({
    lance: n("lance"),
    comissaoPct: n("comissaoPct"),
    itbiPct: n("itbiPct"),
    registroPct: n("registroPct"),
    imissaoPct: n("imissaoPct"),
    manutencaoMensal: n("manutencaoMensal"),
    manutencaoMeses: Math.round(n("manutencaoMeses")),
    vendaPrevista: n("vendaPrevista"),
    despesaVendaPct: n("despesaVendaPct"),
    irModo: v.irModo,
    irPct: n("irPct"),
  });
  const campo = (k: keyof ValoresSimulacao, rotulo: string, extra = "") => (
    <div className={extra}>
      <label className="rotulo" htmlFor={k}>{rotulo}</label>
      <input id={k} name={k} inputMode="decimal" value={v[k]} onChange={(e) => setV({ ...v, [k]: e.target.value })} className="campo" />
    </div>
  );
  const linha = (rotulo: string, valor: number, destaque = "") => (
    <tr className={destaque}><td className="py-1.5 pr-2">{rotulo}</td><td className="whitespace-nowrap text-right font-medium">{formatarMoeda(valor)}</td></tr>
  );

  return (
    <div className="grid gap-4 lg:grid-cols-2">
      <div className="grid grid-cols-2 gap-3">
        {campo("lance", "Valor do lance (R$)", "col-span-2")}
        {campo("comissaoPct", "Comissão do leiloeiro (%)")}
        {campo("itbiPct", "ITBI (%)")}
        {campo("registroPct", "Registro (%)")}
        {campo("imissaoPct", "Imissão na posse (%)")}
        {campo("manutencaoMensal", "Manutenção por mês (R$)")}
        {campo("manutencaoMeses", "Meses até a venda")}
        {campo("vendaPrevista", "Valor de venda previsto (R$)")}
        {campo("despesaVendaPct", "Despesas de venda, ex. corretagem (%)")}
        <div>
          <label className="rotulo" htmlFor="irModo">Imposto sobre o ganho</label>
          <select id="irModo" name="irModo" value={v.irModo} onChange={(e) => setV({ ...v, irModo: e.target.value as ValoresSimulacao["irModo"] })} className="campo">
            <option value="PF">Pessoa física, alíquotas progressivas</option>
            <option value="MANUAL">Alíquota manual</option>
            <option value="NENHUM">Não calcular</option>
          </select>
        </div>
        {v.irModo === "MANUAL" ? campo("irPct", "Alíquota (%)") : <input type="hidden" name="irPct" value={v.irPct} />}
        <p className="col-span-2 text-xs text-slate-500">
          Comissão, ITBI e registro vêm com valores de partida. Troque pelos números do edital, do município e do cartório.
          {ocupado && " Imóvel ocupado: informe o custo estimado da imissão na posse."}
        </p>
      </div>
      <div>
        <table className="w-full text-sm">
          <tbody className="divide-y divide-slate-100">
            {linha("Lance", n("lance"))}
            {linha("Comissão do leiloeiro", r.comissao)}
            {linha("ITBI", r.itbi)}
            {linha("Registro", r.registro)}
            {linha("Imissão na posse", r.imissao)}
            {linha("Manutenção", r.manutencao)}
            {linha("Custo total", r.custoTotal, "bg-slate-50 font-semibold")}
            {linha("Venda prevista", n("vendaPrevista"))}
            {r.despesaVenda > 0 && linha("Despesas de venda", r.despesaVenda)}
            {linha("Ganho de capital tributável", r.ganhoCapital)}
            {linha("Imposto sobre o ganho", r.imposto)}
            {linha("Lucro antes do imposto", r.lucroAntesIr)}
            <tr className="bg-marca-50 font-semibold">
              <td className="py-2 pr-2">Lucro líquido</td>
              <td className={`text-right ${r.lucroLiquido < 0 ? "text-red-700" : "text-green-700"}`}>{formatarMoeda(r.lucroLiquido)}</td>
            </tr>
          </tbody>
        </table>
        <div className="mt-3 grid grid-cols-2 gap-2 text-center text-sm">
          <div className="rounded border border-slate-200 p-2"><p className="text-xs text-slate-500">Retorno líquido</p><p className="font-semibold">{pct(r.retornoPct)}</p></div>
          <div className="rounded border border-slate-200 p-2"><p className="text-xs text-slate-500">Retorno ao mês</p><p className="font-semibold">{r.retornoMensalPct ? pct(r.retornoMensalPct) : "-"}</p></div>
        </div>
        <p className="mt-3 text-xs text-slate-500">
          Base do imposto: venda, menos despesas de venda, menos o custo de aquisição (lance, comissão, ITBI, registro e imissão), sem a manutenção.
          Alíquotas progressivas do art. 21 da Lei 8.981/1995, na redação da Lei 13.259/2016, sem isenções nem fatores de redução.{" "}
          <a className="link" href="https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2016/lei/l13259.htm" target="_blank" rel="noreferrer">Lei 13.259/2016 no Planalto</a>{" "}
          <span className="font-bold uppercase text-red-700">CONFERIR INFORMAÇÃO NO TRIBUNAL OU LINK</span>. Confirme o enquadramento com o contador.
        </p>
      </div>
    </div>
  );
}
