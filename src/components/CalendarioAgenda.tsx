import Link from "next/link";
import type { ItemAgenda } from "@/components/ListaCompromissos";
import { DIAS_SEMANA, agruparPorDia, diaDaSemana, type Intervalo, type Visao } from "@/lib/agenda-visao";
import { diaDoCompromisso, horaDoCompromisso } from "@/lib/formatos";
import { TIPOS_COMPROMISSO } from "@/lib/rotulos";

/** Cores por tipo de compromisso (legenda exibida abaixo do calendário). */
export const CORES_TIPO: Record<string, string> = {
  PRAZO: "border-red-300 bg-red-50 text-red-800",
  AUDIENCIA: "border-purple-300 bg-purple-50 text-purple-800",
  REUNIAO: "border-sky-300 bg-sky-50 text-sky-800",
  TAREFA: "border-emerald-300 bg-emerald-50 text-emerald-800",
  LEMBRETE: "border-slate-300 bg-slate-50 text-slate-700",
};

function Chip({ c, compacto }: { c: ItemAgenda; compacto?: boolean }) {
  const hora = horaDoCompromisso(c);
  const inativo = c.status !== "PENDENTE";
  const texto = `${hora ? `${hora} ` : ""}${c.titulo}`;
  const titulo = `${TIPOS_COMPROMISSO[c.tipo]}${hora ? ` às ${hora}` : ""}: ${c.titulo}${c.processo ? ` (${c.processo.titulo})` : ""}${c.consultivo ? ` (Consultivo: ${c.consultivo.titulo})` : ""} · ${c.responsavel.nome}${inativo ? ` · ${c.status === "CONCLUIDO" ? "concluído" : "cancelado"}` : ""}`;
  const href = c.processo ? `/processos/${c.processo.id}` : c.consultivo ? `/consultivo/${c.consultivo.id}` : null;
  const classe = `block truncate rounded border px-1.5 py-0.5 text-xs ${CORES_TIPO[c.tipo]} ${inativo ? "line-through opacity-60" : ""}`;
  const conteudo = (
    <>
      {!compacto && <span className="font-medium">{TIPOS_COMPROMISSO[c.tipo]} · </span>}
      {texto}
      {!compacto && c.processo && <span className="block truncate opacity-80">{c.processo.titulo}</span>}
      {!compacto && c.consultivo && <span className="block truncate opacity-80">Consultivo: {c.consultivo.titulo}</span>}
      {!compacto && <span className="block truncate opacity-80">{c.responsavel.nome}{c.local ? ` · ${c.local}` : ""}</span>}
    </>
  );
  return href ? (
    <Link href={href} title={titulo} className={classe} data-compromisso={c.id}>{conteudo}</Link>
  ) : (
    <span title={titulo} className={classe} data-compromisso={c.id}>{conteudo}</span>
  );
}

export function CalendarioAgenda({
  visao,
  intervalo,
  itens,
  hoje,
  linkDia,
}: {
  visao: Visao;
  intervalo: Intervalo;
  itens: ItemAgenda[];
  hoje: string;
  linkDia: (dia: string) => string;
}) {
  const porDia = agruparPorDia(itens, diaDoCompromisso, intervalo.dias);

  if (visao === "dia") {
    const doDia = porDia.get(intervalo.inicio) ?? [];
    const diaTodo = doDia.filter((c) => c.tipo === "PRAZO");
    const comHora = doDia.filter((c) => c.tipo !== "PRAZO");
    const horas = new Map<string, ItemAgenda[]>();
    for (const c of comHora) {
      const h = horaDoCompromisso(c).slice(0, 2);
      horas.set(h, [...(horas.get(h) ?? []), c]);
    }
    const faixa = Array.from({ length: 15 }, (_, i) => String(i + 7).padStart(2, "0"));
    for (const h of horas.keys()) if (!faixa.includes(h)) faixa.push(h);
    faixa.sort();
    return (
      <div className="cartao space-y-2" data-calendario="dia">
        <div className="rounded border border-slate-200 p-2">
          <p className="mb-1 text-xs font-semibold uppercase text-slate-500">Prazos do dia</p>
          {diaTodo.length ? <div className="space-y-1">{diaTodo.map((c) => <Chip key={c.id} c={c} />)}</div> : <p className="text-xs text-slate-400">Nenhum prazo.</p>}
        </div>
        <div className="divide-y divide-slate-100 rounded border border-slate-200">
          {faixa.map((h) => (
            <div key={h} className="grid grid-cols-[3.5rem_1fr] gap-2 px-2 py-1">
              <span className="text-xs text-slate-500">{h}:00</span>
              <div className="min-h-6 space-y-1">{(horas.get(h) ?? []).map((c) => <Chip key={c.id} c={c} />)}</div>
            </div>
          ))}
        </div>
      </div>
    );
  }

  const limite = visao === "mes" ? 3 : 50;
  return (
    <div className="cartao overflow-x-auto" data-calendario={visao}>
      <div className="grid min-w-[42rem] grid-cols-7 gap-px rounded border border-slate-200 bg-slate-200">
        {DIAS_SEMANA.map((d) => (
          <div key={d} className="bg-slate-50 px-2 py-1 text-center text-xs font-semibold text-slate-600">{d}</div>
        ))}
        {intervalo.dias.map((dia) => {
          const lista = porDia.get(dia) ?? [];
          const fora = intervalo.mesReferencia && !dia.startsWith(intervalo.mesReferencia);
          const fimDeSemana = diaDaSemana(dia) >= 5;
          return (
            <div
              key={dia}
              data-dia={dia}
              className={`${visao === "mes" ? "min-h-24" : "min-h-48"} space-y-1 p-1 ${fora ? "bg-slate-50 text-slate-400" : fimDeSemana ? "bg-slate-50/60" : "bg-white"}`}
            >
              <Link
                href={linkDia(dia)}
                className={`inline-block rounded px-1 text-xs ${dia === hoje ? "bg-marca-600 font-semibold text-white" : "hover:bg-slate-100"}`}
                title="Abrir o dia"
              >
                {Number(dia.slice(8))}{visao === "semana" ? `/${dia.slice(5, 7)}` : ""}
              </Link>
              {lista.slice(0, limite).map((c) => <Chip key={c.id} c={c} compacto={visao === "mes"} />)}
              {lista.length > limite && (
                <Link href={linkDia(dia)} className="block text-xs text-marca-700 hover:underline">+{lista.length - limite} mais</Link>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}

export function LegendaTipos() {
  return (
    <div className="flex flex-wrap gap-2 text-xs">
      {Object.entries(TIPOS_COMPROMISSO).map(([t, rotulo]) => (
        <span key={t} className={`rounded border px-2 py-0.5 ${CORES_TIPO[t]}`}>{rotulo}</span>
      ))}
      <span className="rounded border border-slate-300 px-2 py-0.5 text-slate-500 line-through">Concluído ou cancelado</span>
    </div>
  );
}
