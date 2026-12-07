import Link from "next/link";
import { usuarioAtual } from "@/lib/auth";
import { pode } from "@/lib/permissoes";
import { agendaPendente, agendaPeriodo } from "@/lib/agenda";
import { FORMATOS, VISOES, agruparPorDia, diaValido, intervalo, lerFormato, lerVisao, type Formato, type Visao } from "@/lib/agenda-visao";
import { diaDoCompromisso, formatarData, hojeSP } from "@/lib/formatos";
import { ListaCompromissos } from "@/components/ListaCompromissos";
import { CalendarioAgenda, LegendaTipos } from "@/components/CalendarioAgenda";

type Parametros = { todos?: string; dias?: string; visao?: string; formato?: string; data?: string };

type Editor = { id: string; todos: boolean };

function montarLink(base: Parametros, mudar: Parametros) {
  const p = new URLSearchParams();
  for (const [k, v] of Object.entries({ ...base, ...mudar })) if (v) p.set(k, v);
  const q = p.toString();
  return q ? `/agenda?${q}` : "/agenda";
}

export default async function PaginaAgenda({ searchParams }: { searchParams: Promise<Parametros> }) {
  const usuario = await usuarioAtual();
  const params = await searchParams;
  const todos = params.todos ? "1" : "";
  const visao = lerVisao(params.visao);
  const formato = lerFormato(params.formato);
  const hoje = hojeSP();
  const data = diaValido(params.data) ? params.data : hoje;
  const podeConfirmar = pode(usuario.perfil, "prazos:confirmar");
  const editor = { id: usuario.id, todos: pode(usuario.perfil, "processos:editar_todos") };
  const base: Parametros = { todos, visao: visao === "pendencias" ? undefined : visao, formato, data: data === hoje ? undefined : data };

  return (
    <div className={`${visao !== "pendencias" && formato === "calendario" ? "max-w-6xl" : "max-w-4xl"} space-y-4`}>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Agenda e prazos</h1>
        {pode(usuario.perfil, "prazos:criar") && <Link href="/agenda/novo" className="botao">Novo prazo ou compromisso</Link>}
      </div>

      <nav className="flex flex-wrap items-center gap-2 text-sm" aria-label="Visualização da agenda">
        <div className="inline-flex overflow-hidden rounded-md border border-slate-300" role="group" aria-label="Período">
          {([["pendencias", "Pendências"], ...Object.entries(VISOES)] as [string, string][]).map(([v, rotulo]) => (
            <Link
              key={v}
              href={montarLink(base, { visao: v === "pendencias" ? undefined : v })}
              aria-current={visao === v ? "page" : undefined}
              className={`px-3 py-1.5 ${visao === v ? "bg-marca-600 text-white" : "bg-white hover:bg-slate-50"}`}
            >
              {rotulo}
            </Link>
          ))}
        </div>
        {visao !== "pendencias" && (
          <div className="inline-flex overflow-hidden rounded-md border border-slate-300" role="group" aria-label="Formato">
            {(Object.entries(FORMATOS) as [Formato, string][]).map(([f, rotulo]) => (
              <Link
                key={f}
                href={montarLink(base, { formato: f })}
                aria-current={formato === f ? "page" : undefined}
                className={`px-3 py-1.5 ${formato === f ? "bg-marca-600 text-white" : "bg-white hover:bg-slate-50"}`}
              >
                {rotulo}
              </Link>
            ))}
          </div>
        )}
        <Link href={montarLink(base, { todos: todos ? undefined : "1" })} className="botao-secundario">
          {todos ? "Ver só os meus" : "Ver todo o escritório"}
        </Link>
      </nav>

      {visao === "pendencias" ? (
        <Pendencias usuarioId={usuario.id} todos={!!todos} dias={params.dias} podeConfirmar={podeConfirmar} editor={editor} />
      ) : (
        <Periodo usuarioId={usuario.id} todos={!!todos} visao={visao} formato={formato} data={data} hoje={hoje} base={base} podeConfirmar={podeConfirmar} editor={editor} />
      )}
    </div>
  );
}

async function Pendencias({ usuarioId, todos, dias = "30", podeConfirmar, editor }: { usuarioId: string; todos: boolean; dias?: string; podeConfirmar: boolean; editor: Editor }) {
  const periodo = Math.min(Math.max(Number(dias) || 30, 1), 365);
  const { atrasados, deHoje, proximos } = await agendaPendente({ responsavelId: todos ? undefined : usuarioId, dias: periodo });
  return (
    <>
      <form className="flex flex-wrap items-center gap-2 text-sm">
        {todos && <input type="hidden" name="todos" value="1" />}
        <select name="dias" defaultValue={String(periodo)} className="campo w-auto" aria-label="Período das pendências">
          <option value="7">Próximos 7 dias</option>
          <option value="30">Próximos 30 dias</option>
          <option value="90">Próximos 90 dias</option>
        </select>
        <button className="botao-secundario">Atualizar</button>
      </form>
      <section className="cartao">
        <h2 className="mb-2 font-semibold text-red-700">Atrasados ({atrasados.length})</h2>
        <ListaCompromissos itens={atrasados} vazio="Nenhum compromisso atrasado." podeConfirmar={podeConfirmar} editor={editor} destaque="atraso" />
      </section>
      <section className="cartao">
        <h2 className="mb-2 font-semibold">Hoje ({deHoje.length})</h2>
        <ListaCompromissos itens={deHoje} vazio="Nada para hoje." podeConfirmar={podeConfirmar} editor={editor} />
      </section>
      <section className="cartao">
        <h2 className="mb-2 font-semibold">Próximos ({proximos.length})</h2>
        <ListaCompromissos itens={proximos} vazio="Nada no período." podeConfirmar={podeConfirmar} editor={editor} />
      </section>
    </>
  );
}

async function Periodo({
  usuarioId, todos, visao, formato, data, hoje, base, podeConfirmar, editor,
}: {
  usuarioId: string; todos: boolean; visao: Visao; formato: Formato; data: string; hoje: string; base: Parametros; podeConfirmar: boolean; editor: Editor;
}) {
  const i = intervalo(visao, data);
  // Na lista mensal mostram-se só os dias do próprio mês
  const dias = formato === "lista" && i.mesReferencia ? i.dias.filter((d) => d.startsWith(i.mesReferencia!)) : i.dias;
  const itens = await agendaPeriodo({ responsavelId: todos ? undefined : usuarioId, inicio: dias[0], fim: dias[dias.length - 1] });
  const linkDia = (d: string) => montarLink(base, { visao: "dia", data: d });
  const porDia = agruparPorDia(itens, diaDoCompromisso, dias);
  const comItens = dias.filter((d) => (porDia.get(d) ?? []).length > 0);
  const pendentes = itens.filter((c) => c.status === "PENDENTE").length;

  return (
    <>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex flex-wrap items-center gap-2 text-sm">
          <Link href={montarLink(base, { data: i.anterior })} className="botao-secundario" aria-label="Período anterior">‹ Anterior</Link>
          <Link href={montarLink(base, { data: undefined })} className="botao-secundario">Hoje</Link>
          <Link href={montarLink(base, { data: i.proximo })} className="botao-secundario" aria-label="Próximo período">Próximo ›</Link>
          <form className="flex items-center gap-1">
            {todos && <input type="hidden" name="todos" value="1" />}
            <input type="hidden" name="visao" value={visao} />
            <input type="hidden" name="formato" value={formato} />
            <input type="date" name="data" defaultValue={data} className="campo w-auto" aria-label="Ir para a data" />
            <button className="botao-secundario">Ir</button>
          </form>
        </div>
        <h2 className="text-lg font-semibold" data-titulo-periodo>{i.titulo}</h2>
      </div>
      <p className="text-sm text-slate-500">
        {itens.length} compromisso(s) no período, {pendentes} pendente(s).
      </p>

      {formato === "calendario" ? (
        <>
          <CalendarioAgenda visao={visao} intervalo={i} itens={itens} hoje={hoje} linkDia={linkDia} />
          <LegendaTipos />
        </>
      ) : comItens.length === 0 ? (
        <section className="cartao"><p className="text-sm text-slate-500">Nenhum compromisso no período.</p></section>
      ) : (
        comItens.map((d) => (
          <section key={d} className="cartao" data-dia={d}>
            <h3 className={`mb-2 font-semibold ${d < hoje ? "text-slate-500" : ""}`}>
              <Link href={linkDia(d)} className="hover:underline">{formatarData(new Date(`${d}T00:00:00Z`))}</Link>
              {d === hoje && <span className="ml-2 rounded bg-marca-600 px-2 py-0.5 text-xs text-white">Hoje</span>}
            </h3>
            <ListaCompromissos itens={porDia.get(d) ?? []} vazio="" podeConfirmar={podeConfirmar} editor={editor} />
          </section>
        ))
      )}
    </>
  );
}
