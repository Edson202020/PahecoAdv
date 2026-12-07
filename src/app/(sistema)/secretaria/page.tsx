import Link from "next/link";
import type { StatusMensagem } from "@prisma/client";
import { db } from "@/lib/db";
import { exigirPagina } from "@/lib/auth";
import { listarAdvogados, listarClientesResumo } from "@/lib/consultas";
import { formatarDataHora, hojeSP } from "@/lib/formatos";
import { sugerirData } from "@/lib/whatsapp";
import { Formulario } from "@/components/Formulario";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { Midia } from "./Midia";
import { agendarDaMensagem, alterarStatusMensagem, criarAtendimentoDaMensagem, vincularMensagem } from "./acoes";

const ABAS: Record<StatusMensagem, string> = { NOVA: "Novas", TRIADA: "Triadas", ARQUIVADA: "Arquivadas" };

export default async function PaginaSecretaria({ searchParams }: { searchParams: Promise<{ aba?: string }> }) {
  await exigirPagina("secretaria:usar");
  const { aba: abaParam } = await searchParams;
  const aba = (abaParam && abaParam in ABAS ? abaParam : "NOVA") as StatusMensagem;
  const [mensagens, contagens, advogados, clientes, configurado] = await Promise.all([
    db.mensagemWhatsapp.findMany({
      where: { status: aba },
      orderBy: { recebidaEm: aba === "NOVA" ? "asc" : "desc" },
      take: 50,
      omit: { midiaDados: true },
      include: {
        cliente: { select: { id: true, nome: true } },
        processo: { select: { id: true, titulo: true, responsavelId: true } },
        atendimento: { select: { id: true, assunto: true } },
        compromissos: { select: { id: true, titulo: true, responsavel: { select: { nome: true } } } },
      },
    }),
    db.mensagemWhatsapp.groupBy({ by: ["status"], _count: true }),
    listarAdvogados(),
    listarClientesResumo(),
    Promise.resolve(!!process.env.WHATSAPP_APP_SECRET && !!process.env.WHATSAPP_VERIFY_TOKEN),
  ]);
  const comArquivo = new Set(
    (await db.mensagemWhatsapp.findMany({
      where: { id: { in: mensagens.map((m) => m.id) }, midiaDados: { not: null } },
      select: { id: true },
    })).map((m) => m.id),
  );
  const processosPorCliente = new Map<string, { id: string; titulo: string; responsavelId: string | null }[]>();
  const idsClientes = [...new Set(mensagens.map((m) => m.clienteId).filter((x): x is string => !!x))];
  if (idsClientes.length) {
    const vinculos = await db.processoCliente.findMany({
      where: { clienteId: { in: idsClientes }, processo: { status: "ATIVO" } },
      select: { clienteId: true, processo: { select: { id: true, titulo: true, responsavelId: true } } },
    });
    for (const v of vinculos) processosPorCliente.set(v.clienteId, [...(processosPorCliente.get(v.clienteId) ?? []), v.processo]);
  }
  const hoje = hojeSP();

  return (
    <div className="max-w-5xl space-y-4">
      <div>
        <h1 className="text-2xl font-semibold">Secretária assistente (WhatsApp)</h1>
        <p className="text-sm text-slate-500">
          Mensagens recebidas no WhatsApp do escritório. Cada uma fica na pasta do cliente; daqui se agenda prazo,
          providência ou lembrete para o responsável e o sócio administrador.
        </p>
        {!configurado && (
          <p className="mt-2 rounded bg-amber-50 p-2 text-sm text-amber-800">
            Integração ainda não configurada: cadastre WHATSAPP_VERIFY_TOKEN e WHATSAPP_APP_SECRET e aponte o webhook da
            Meta para <code>/api/whatsapp</code> (veja o README).
            Para baixar arquivos e degravar áudios: WHATSAPP_ACCESS_TOKEN e TRANSCRICAO_API_KEY.
          </p>
        )}
      </div>
      <nav className="flex gap-1 border-b border-slate-200">
        {(Object.keys(ABAS) as StatusMensagem[]).map((a) => (
          <Link key={a} href={`/secretaria?aba=${a}`}
            className={`-mb-px border-b-2 px-3 py-2 text-sm ${a === aba ? "border-marca-600 font-medium text-marca-700" : "border-transparent text-slate-500"}`}>
            {ABAS[a]} ({contagens.find((c) => c.status === a)?._count ?? 0})
          </Link>
        ))}
      </nav>

      <ul className="space-y-3">
        {mensagens.map((m) => {
          const processos = m.clienteId ? (processosPorCliente.get(m.clienteId) ?? []) : [];
          const responsavelPadrao = m.processo?.responsavelId ?? processos[0]?.responsavelId ?? advogados[0]?.id;
          const data = sugerirData(`${m.texto} ${m.transcricao ?? ""}`, m.recebidaEm) ?? hoje;
          return (
            <li key={m.id} className="cartao space-y-3 text-sm">
              <div className="flex flex-wrap items-start justify-between gap-2">
                <div>
                  <p className="font-medium">
                    {m.cliente ? (
                      <Link href={`/clientes/${m.cliente.id}`} className="link">{m.cliente.nome}</Link>
                    ) : m.atendimento ? (
                      <Link href={`/atendimentos/${m.atendimento.id}`} className="link">{m.nomeContato ?? m.telefone} (atendimento)</Link>
                    ) : (
                      <span>{m.nomeContato ?? "Contato não cadastrado"}</span>
                    )}
                    <span className="font-normal text-slate-500"> · +{m.telefone} · {formatarDataHora(m.recebidaEm)}</span>
                  </p>
                  {m.processo && <p className="text-xs"><Link href={`/processos/${m.processo.id}`} className="link">{m.processo.titulo}</Link></p>}
                </div>
                <div className="flex flex-wrap gap-1">
                  {m.status !== "ARQUIVADA" && (
                    <form action={alterarStatusMensagem.bind(null, m.id, "ARQUIVADA")}><button className="botao-secundario px-2 py-1 text-xs">Arquivar sem agendar</button></form>
                  )}
                  {m.status !== "NOVA" && (
                    <form action={alterarStatusMensagem.bind(null, m.id, "NOVA")}><button className="botao-secundario px-2 py-1 text-xs">Voltar para novas</button></form>
                  )}
                </div>
              </div>
              <p className="whitespace-pre-wrap rounded bg-slate-50 p-2">{m.texto}</p>
              <Midia m={{ ...m, temArquivo: comArquivo.has(m.id) }} />
              {m.compromissos.length > 0 && (
                <ul className="text-xs text-green-800">
                  {m.compromissos.map((c) => <li key={c.id}>Agendado: {c.titulo} · {c.responsavel.nome}</li>)}
                </ul>
              )}

              {!m.cliente && (
                <div className="flex flex-wrap items-end gap-3 rounded border border-slate-200 p-2">
                  <Formulario acao={vincularMensagem.bind(null, m.id)} className="flex flex-wrap items-end gap-2">
                    <label className="text-xs">
                      <span className="rotulo">Arquivar na pasta do cliente</span>
                      <select name="clienteId" className="campo" defaultValue="">
                        <option value="">Escolha</option>
                        {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
                      </select>
                    </label>
                    <BotaoEnviar>Vincular</BotaoEnviar>
                  </Formulario>
                  {!m.atendimento && (
                    <form action={criarAtendimentoDaMensagem.bind(null, m.id)}>
                      <button className="botao-secundario">Novo atendimento (CRM)</button>
                    </form>
                  )}
                </div>
              )}

              {m.status === "NOVA" && (
                <details className="rounded border border-slate-200 p-2" open={aba === "NOVA"}>
                  <summary className="cursor-pointer font-medium">Agendar prazo, providência ou lembrete</summary>
                  <Formulario acao={agendarDaMensagem.bind(null, m.id)} className="mt-2 grid gap-2 sm:grid-cols-2">
                    <label><span className="rotulo">Tipo</span>
                      <select name="tipo" className="campo" defaultValue="TAREFA">
                        <option value="PRAZO">Prazo</option>
                        <option value="TAREFA">Providência</option>
                        <option value="LEMBRETE">Lembrete</option>
                        <option value="REUNIAO">Reunião</option>
                      </select>
                    </label>
                    <label><span className="rotulo">Título</span>
                      <input name="titulo" className="campo" defaultValue={`WhatsApp: ${(m.transcricao ?? m.texto).slice(0, 60)}`} required />
                    </label>
                    <label><span className="rotulo">Data {data !== hoje && <em className="font-normal text-slate-500">(sugerida pela mensagem)</em>}</span>
                      <input type="date" name="data" className="campo" defaultValue={data} required />
                    </label>
                    <label><span className="rotulo">Hora (não vale para prazo)</span>
                      <input type="time" name="hora" className="campo" defaultValue="09:00" />
                    </label>
                    <label><span className="rotulo">Responsável</span>
                      <select name="responsavelId" className="campo" defaultValue={responsavelPadrao}>
                        {advogados.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
                      </select>
                    </label>
                    <label><span className="rotulo">Processo</span>
                      <select name="processoId" className="campo" defaultValue={m.processoId ?? processos[0]?.id ?? ""}>
                        <option value="">Nenhum</option>
                        {processos.map((p) => <option key={p.id} value={p.id}>{p.titulo}</option>)}
                        {m.processo && !processos.some((p) => p.id === m.processo!.id) && <option value={m.processo.id}>{m.processo.titulo}</option>}
                      </select>
                    </label>
                    <label className="sm:col-span-2"><span className="rotulo">Observação</span>
                      <textarea name="descricao" className="campo" rows={2} placeholder="A mensagem original já vai junto." />
                    </label>
                    <label className="flex items-center gap-2 sm:col-span-2">
                      <input type="checkbox" name="incluirSocio" defaultChecked /> Também na agenda do sócio administrador
                    </label>
                    <div className="sm:col-span-2"><BotaoEnviar>Agendar e marcar como triada</BotaoEnviar></div>
                  </Formulario>
                </details>
              )}
            </li>
          );
        })}
        {mensagens.length === 0 && <li className="text-sm text-slate-500">Nenhuma mensagem nesta aba.</li>}
      </ul>
    </div>
  );
}
