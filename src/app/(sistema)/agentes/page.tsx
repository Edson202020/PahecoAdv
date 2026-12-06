import Link from "next/link";
import { db } from "@/lib/db";
import { exigir } from "@/lib/auth";
import { AGENTES, AVISO_CONFERIR, LEIS, PORTAIS } from "@/lib/agentes";
import { iaConfigurada, modeloAgentes } from "@/lib/claude";

export default async function CatalogoAgentes() {
  await exigir("agentes:consultar");
  const [processos, casos] = await Promise.all([
    db.processo.findMany({ where: { NOT: { agentes: { isEmpty: true } } }, select: { id: true, titulo: true, agentes: true }, orderBy: { titulo: "asc" } }),
    db.consultivo.findMany({ where: { NOT: { agentes: { isEmpty: true } } }, select: { id: true, titulo: true, agentes: true }, orderBy: { titulo: "asc" } }),
  ]);

  return (
    <div className="space-y-6">
      <div>
        <h1 className="text-2xl font-semibold">Agentes especialistas</h1>
        <p className="mt-1 text-sm text-slate-600">
          Cada processo ou caso consultivo tem o seu núcleo de agentes, marcado em caixas de seleção na própria pasta. Lá você consulta um agente
          ou reúne o núcleo: os especialistas analisam em paralelo e um coordenador consolida convergências, divergências e estratégia.
        </p>
        <p className="mt-2 text-sm">
          Toda citação vem com o link oficial e a frase <strong className="uppercase text-red-600">{AVISO_CONFERIR}</strong>. O texto é rascunho
          para revisão do advogado responsável.
        </p>
        <p className="mt-2 text-xs text-slate-500">
          {iaConfigurada() ? `Configurado (modelo ${modeloAgentes()}).` : "Não configurado: defina ANTHROPIC_API_KEY no servidor."}
        </p>
      </div>

      <div className="grid gap-4 md:grid-cols-2">
        {AGENTES.map((a) => {
          const procs = processos.filter((p) => p.agentes.includes(a.id));
          const cons = casos.filter((c) => c.agentes.includes(a.id));
          return (
            <section key={a.id} className="cartao space-y-2">
              <h2 className="font-semibold">{a.nome}</h2>
              <p className="text-sm text-slate-600">{a.foco}</p>
              <details>
                <summary className="cursor-pointer text-sm">Fontes oficiais ({a.leis.length})</summary>
                <ul className="mt-1 ml-5 list-disc text-sm">
                  {a.leis.map((k) => (
                    <li key={k}><a href={LEIS[k][1]} target="_blank" rel="noopener noreferrer" className="link">{LEIS[k][0]}</a></li>
                  ))}
                  {a.trib.map((t) => (
                    <li key={t}><a href={PORTAIS[t]} target="_blank" rel="noopener noreferrer" className="link">Jurisprudência {t}</a></li>
                  ))}
                </ul>
              </details>
              <p className="text-sm">
                <span className="text-slate-500">Núcleos: </span>
                {procs.length + cons.length === 0 && <span className="text-slate-500">nenhuma pasta</span>}
                {procs.map((p, i) => (
                  <span key={p.id}>{i > 0 && ", "}<Link href={`/processos/${p.id}#agentes`} className="link">{p.titulo}</Link></span>
                ))}
                {cons.map((c, i) => (
                  <span key={c.id}>{(i > 0 || procs.length > 0) && ", "}<Link href={`/consultivo/${c.id}#agentes`} className="link">{c.titulo}</Link> <span className="text-xs text-slate-500">(consultivo)</span></span>
                ))}
              </p>
            </section>
          );
        })}
      </div>
    </div>
  );
}
