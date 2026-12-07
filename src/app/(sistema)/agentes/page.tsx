import Link from "next/link";
import { db } from "@/lib/db";
import { exigirPagina } from "@/lib/auth";
import { AGENTES, AVISO_CONFERIR, LEIS, PORTAIS, TODOS_AGENTES } from "@/lib/agentes";
import { pode } from "@/lib/permissoes";
import { conexoesDisponiveis } from "@/lib/agentes-servidor";
import { Formulario } from "@/components/Formulario";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { salvarPadrao } from "./config-acoes";

const EXEMPLO =
  "Ex.: Tratar o cliente por Vossa Senhoria. Estrutura: dos fatos, do direito, dos pedidos. Pedidos numerados. Citar a lei por extenso na primeira menção. Linguagem direta, parágrafos curtos.";

/** Padrão de redação do agente: do escritório (sócio edita, demais leem) e o pessoal do advogado. */
function Padrao({ agente, escritorio, pessoal, ehSocio }: { agente: string; escritorio: string; pessoal: string; ehSocio: boolean }) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div>
        <span className="rotulo">Padrão do escritório</span>
        {ehSocio ? (
          <Formulario acao={salvarPadrao.bind(null, agente, "escritorio")} className="space-y-2">
            <textarea name="instrucoes" rows={4} className="campo" defaultValue={escritorio} placeholder={EXEMPLO} maxLength={8000} />
            <BotaoEnviar>Salvar do escritório</BotaoEnviar>
          </Formulario>
        ) : (
          <p className="whitespace-pre-wrap rounded bg-slate-50 p-2 text-sm text-slate-600">{escritorio || "Nenhum."}</p>
        )}
      </div>
      <div>
        <span className="rotulo">Meu padrão (prevalece sobre o do escritório)</span>
        <Formulario acao={salvarPadrao.bind(null, agente, "pessoal")} className="space-y-2">
          <textarea name="instrucoes" rows={4} className="campo" defaultValue={pessoal} placeholder={EXEMPLO} maxLength={8000} />
          <BotaoEnviar>Salvar meu padrão</BotaoEnviar>
        </Formulario>
      </div>
    </div>
  );
}

export default async function CatalogoAgentes() {
  const usuario = await exigirPagina("agentes:consultar");
  const ehSocio = pode(usuario.perfil, "usuarios:gerenciar");
  const [processos, casos, padroes, sistemas] = await Promise.all([
    db.processo.findMany({ where: { NOT: { agentes: { isEmpty: true } } }, select: { id: true, titulo: true, agentes: true }, orderBy: { titulo: "asc" } }),
    db.consultivo.findMany({ where: { NOT: { agentes: { isEmpty: true } } }, select: { id: true, titulo: true, agentes: true }, orderBy: { titulo: "asc" } }),
    db.padraoAgente.findMany({ where: { OR: [{ usuarioId: null }, { usuarioId: usuario.id }] } }),
    conexoesDisponiveis(usuario.id),
  ]);
  const padrao = (agente: string, pessoal: boolean) =>
    padroes.find((p) => p.agente === agente && (pessoal ? p.usuarioId === usuario.id : p.usuarioId === null))?.instrucoes ?? "";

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
        <p className="mt-2 text-sm">
          <Link href="/agentes/sistemas" className="link">Sistemas de IA</Link>:{" "}
          {sistemas.length ? sistemas.map((c) => c.nome).join(", ") : <span className="text-amber-700">nenhum conectado ainda</span>}
        </p>
      </div>

      <section className="cartao space-y-2">
        <h2 className="font-semibold">Padrão de redação de todos os agentes</h2>
        <p className="text-sm text-slate-600">
          Vale para todos os agentes e para o coordenador da reunião. Cada agente pode ter ainda o seu padrão próprio (abaixo). As
          regras fixas (não inventar fontes, link e aviso de conferência, sem travessões) sempre prevalecem.
        </p>
        <Padrao agente={TODOS_AGENTES} escritorio={padrao(TODOS_AGENTES, false)} pessoal={padrao(TODOS_AGENTES, true)} ehSocio={ehSocio} />
      </section>

      <div className="grid gap-4 xl:grid-cols-2">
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
              <details open={Boolean(padrao(a.id, false) || padrao(a.id, true))}>
                <summary className="cursor-pointer text-sm">
                  Padrão de redação deste agente
                  {(padrao(a.id, false) || padrao(a.id, true)) && <span className="ml-1 rounded bg-blue-100 px-1 text-xs text-blue-800">cadastrado</span>}
                </summary>
                <div className="mt-2"><Padrao agente={a.id} escritorio={padrao(a.id, false)} pessoal={padrao(a.id, true)} ehSocio={ehSocio} /></div>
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
