import Link from "next/link";
import { db } from "@/lib/db";
import { AGENTES, TAREFAS_IA, AVISO_CONFERIR, agentePorId, sugerirNucleo } from "@/lib/agentes";
import { PROVEDORES } from "@/lib/ia";
import { conexoesDisponiveis } from "@/lib/agentes-servidor";
import { pode } from "@/lib/permissoes";
import { formatarDataHora } from "@/lib/formatos";
import type { AreaDireito, Perfil } from "@prisma/client";
import { consultarNucleo, excluirConsulta, prepararNotebook, salvarNotebookPasta, salvarNucleo, type Pasta } from "@/app/(sistema)/agentes/acoes";
import { PainelNotebookLM } from "./PainelNotebookLM";
import { Formulario } from "./Formulario";
import { BotaoEnviar } from "./BotaoEnviar";
import { BotaoConfirmar } from "./BotaoConfirmar";
import { FormConsultaAgentes } from "./FormConsultaAgentes";
import { TextoIA } from "./TextoIA";

type Parecer = { agente: string; sistema?: string; texto: string; erro?: string };

/** Núcleo de agentes especialistas da pasta, consulta individual ou reunião, e histórico. */
export async function PainelAgentes({
  tipo,
  id,
  area,
  dica,
  agentes,
  notebookUrl,
  podeEditar,
  usuario,
}: {
  tipo: Pasta;
  id: string;
  area: AreaDireito;
  dica?: string | null;
  agentes: string[];
  notebookUrl?: string | null;
  podeEditar: boolean;
  usuario: { id: string; perfil: Perfil };
}) {
  const consultas = await db.consultaIA.findMany({
    where: tipo === "processo" ? { processoId: id } : { consultivoId: id },
    orderBy: { criadoEm: "desc" },
    take: 20,
    include: { usuario: { select: { nome: true } } },
  });
  const conexoes = pode(usuario.perfil, "agentes:consultar") ? await conexoesDisponiveis(usuario.id) : [];
  const sistemas = conexoes.map((c, i) => ({
    id: c.id,
    nome: c.nome,
    detalhe: `${PROVEDORES[c.provedor].nome}${c.modelo ? ` · ${c.modelo}` : ""}${c.pessoal ? " · pessoal" : " · escritório"}`,
    padrao: i === 0,
  }));
  const sugestao = sugerirNucleo(area, dica);
  const marcados = new Set(agentes.length ? agentes : sugestao);
  const nucleo = agentes.map((a) => agentePorId(a)).filter((a) => !!a).map((a) => ({ id: a.id, nome: a.nome }));
  const podeConsultar = pode(usuario.perfil, "agentes:consultar");
  const ehSocio = pode(usuario.perfil, "processos:editar_todos");
  const nome = (a: string) => agentePorId(a)?.nome ?? a;

  return (
    <section className="cartao space-y-4" id="agentes">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <h2 className="text-lg font-semibold">Agentes especialistas</h2>
        <Link href="/agentes" className="link text-sm">Ver catálogo e fontes</Link>
      </div>

      <div>
        <h3 className="font-medium">Núcleo da pasta</h3>
        {!agentes.length && (
          <p className="text-sm text-slate-600">Nenhum agente vinculado ainda. As caixas abaixo vêm marcadas com a sugestão pela área; confirme e salve.</p>
        )}
        {podeEditar ? (
          <Formulario acao={salvarNucleo.bind(null, tipo, id)} className="mt-2 space-y-3">
            <div className="grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
              {AGENTES.map((a) => (
                <label key={a.id} className="flex items-start gap-2" title={a.foco}>
                  <input type="checkbox" name="agentes" value={a.id} defaultChecked={marcados.has(a.id)} className="mt-1" />
                  <span>{a.nome}{sugestao.includes(a.id) && <span className="ml-1 text-xs text-slate-500">(sugerido)</span>}</span>
                </label>
              ))}
            </div>
            <BotaoEnviar>Salvar núcleo</BotaoEnviar>
          </Formulario>
        ) : (
          <p className="mt-1 text-sm">{nucleo.map((a) => a.nome).join(", ") || "Sem núcleo definido."}</p>
        )}
      </div>

      {podeConsultar && (
        <div className="border-t pt-4">
          <h3 className="font-medium">Consultar</h3>
          {sistemas.length ? (
            <>
              <p className="mb-2 text-xs text-slate-500">
                O texto é um rascunho para revisão do advogado. Toda lei e julgado citado traz o link oficial e a frase{" "}
                <strong className="uppercase text-red-600">{AVISO_CONFERIR}</strong>. Os dados enviados seguem para o sistema de IA escolhido. Os padrões de redação cadastrados em <Link href="/agentes" className="link">Agentes especialistas</Link> entram em toda consulta.
              </p>
              <FormConsultaAgentes
                acao={consultarNucleo.bind(null, tipo, id)}
                nucleo={nucleo}
                todos={AGENTES.map((a) => ({ id: a.id, nome: a.nome }))}
                tarefas={TAREFAS_IA}
                sistemas={sistemas}
              />
            </>
          ) : (
            <p className="text-sm text-amber-700">
              Nenhum sistema de IA conectado. Cadastre o seu (Claude, ChatGPT, Gemini ou outro) ou peça ao sócio o do escritório em{" "}
              <Link href="/agentes/sistemas" className="link">Sistemas de IA</Link>.
            </p>
          )}
        </div>
      )}

      {podeConsultar && (
        <details className="border-t pt-4" open={Boolean(notebookUrl)}>
          <summary className="cursor-pointer font-medium">NotebookLM {notebookUrl && <span className="ml-1 rounded bg-blue-100 px-1 text-xs text-blue-800">caderno vinculado</span>}</summary>
          <p className="mt-1 text-xs text-slate-500">
            O NotebookLM não tem API de consulta. Vincule aqui o caderno com os documentos da pasta; o sistema prepara as instruções do
            agente, com os padrões cadastrados e os dados da pasta, para você colar no chat do caderno.
          </p>
          {podeEditar ? (
            <Formulario acao={salvarNotebookPasta.bind(null, tipo, id)} className="mt-2 flex flex-wrap items-end gap-2">
              <label className="block flex-1">
                <span className="rotulo">Link do caderno desta pasta</span>
                <input name="notebookUrl" className="campo" defaultValue={notebookUrl ?? ""} placeholder="https://notebooklm.google.com/notebook/..." />
              </label>
              <BotaoEnviar>Salvar link</BotaoEnviar>
            </Formulario>
          ) : (
            notebookUrl && <a href={notebookUrl} target="_blank" rel="noopener noreferrer" className="link text-sm">Abrir caderno</a>
          )}
          <div className="mt-3">
            <PainelNotebookLM
              acao={prepararNotebook.bind(null, tipo, id)}
              agentes={[...nucleo, ...AGENTES.filter((a) => !agentes.includes(a.id)).map((a) => ({ id: a.id, nome: a.nome }))]}
              tarefas={TAREFAS_IA}
            />
          </div>
        </details>
      )}

      <div className="border-t pt-4">
        <h3 className="font-medium">Histórico de consultas</h3>
        {consultas.length === 0 && <p className="text-sm text-slate-500">Nenhuma consulta nesta pasta.</p>}
        <div className="space-y-2">
          {consultas.map((c, i) => {
            const pareceres = (c.pareceres ?? []) as Parecer[];
            return (
              <details key={c.id} open={i === 0} className="rounded border border-slate-200 p-3">
                <summary className="cursor-pointer text-sm">
                  <strong>{c.modo === "reuniao" ? "Reunião do núcleo" : nome(c.agentes[0])}</strong> · {c.tarefa} · {formatarDataHora(c.criadoEm)} · {c.usuario.nome}
                  {c.erro && <span className="ml-2 text-xs text-red-700">{c.erro}</span>}
                </summary>
                <div className="mt-3 space-y-4">
                  <p className="whitespace-pre-wrap rounded bg-slate-50 p-2 text-sm text-slate-600"><span className="font-medium">Pedido:</span> {c.pergunta}</p>
                  {c.sintese && (
                    <div className="rounded border-l-4 border-blue-600 bg-blue-50/50 p-3">
                      <h4 className="mb-1 font-semibold">Síntese do coordenador</h4>
                      <TextoIA texto={c.sintese} />
                    </div>
                  )}
                  {pareceres.map((p) => (
                    <details key={p.agente + (p.sistema ?? "")} open={c.modo !== "reuniao"} className="rounded border border-slate-100 p-2">
                      <summary className="cursor-pointer text-sm font-medium">{nome(p.agente)}{p.sistema && <span className="ml-1 font-normal text-slate-500">· {p.sistema}</span>}{p.erro && <span className="ml-2 text-xs text-red-700">{p.erro === "recusado" ? "não respondeu" : p.erro}</span>}</summary>
                      {p.texto && <div className="mt-2"><TextoIA texto={p.texto} /></div>}
                    </details>
                  ))}
                  <div className="flex items-center justify-between text-xs text-slate-500">
                    <span>{c.incluiuDados ? "Com os dados da pasta" : "Sem os dados da pasta"}{c.sistemas.length ? ` · ${c.sistemas.join(", ")}` : ""}{c.modelo ? ` · ${c.modelo}` : ""}</span>
                    {(c.usuarioId === usuario.id || ehSocio) && (
                      <form action={excluirConsulta.bind(null, c.id)}>
                        <BotaoConfirmar mensagem="Excluir esta consulta do histórico?" className="text-red-700 hover:underline">Excluir</BotaoConfirmar>
                      </form>
                    )}
                  </div>
                </div>
              </details>
            );
          })}
        </div>
      </div>
    </section>
  );
}
