import Link from "next/link";
import { IndiceSecoes } from "@/components/IndiceSecoes";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { usuarioAtual } from "@/lib/auth";
import { pode, podeEditarProcesso } from "@/lib/permissoes";
import { listarAdvogados, listarUsuariosAtivos } from "@/lib/consultas";
import { AREAS, TIPOS_COMPROMISSO } from "@/lib/rotulos";
import { formatarData, formatarMoeda, formatarQuando, hojeSP } from "@/lib/formatos";
import { COBRANCAS, STATUS_CONSULTIVO, TIPOS_DESPESA, formatarHoras, resumirTimesheet } from "@/lib/consultivo";
import { Formulario } from "@/components/Formulario";
import { ListaCalculos } from "@/components/ListaCalculos";
import { PainelAgentes } from "@/components/PainelAgentes";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { BotaoConfirmar } from "@/components/BotaoConfirmar";
import { concluir } from "@/app/(sistema)/agenda/acoes";
import { CamposConsultivo } from "../CamposConsultivo";
import { ExcluirComDuploComando } from "@/components/ExcluirComDuploComando";
import { duploComandoAtivo, impactosConsultivo } from "@/lib/exclusoes";
import { CampoHoras } from "../CampoHoras";
import {
  adicionarEtapa,
  agendarNoConsultivo,
  alternarCompartilhamento,
  alternarEtapa,
  apontarHoras,
  editarConsultivo,
  excluirConsultivo,
  excluirApontamento,
  faturarHoras,
  lancarDespesa,
} from "../acoes";

// A reunião de agentes pode levar alguns minutos.
export const maxDuration = 300;

export default async function DetalheConsultivo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usuario = await usuarioAtual();
  const caso = await db.consultivo.findUnique({
    where: { id },
    include: {
      cliente: { select: { id: true, nome: true } },
      responsavel: { select: { nome: true } },
      etapas: { orderBy: { ordem: "asc" } },
      compromissos: {
        where: { status: { not: "CANCELADO" } },
        orderBy: { inicio: "asc" },
        include: { responsavel: { select: { nome: true } } },
      },
      apontamentos: { orderBy: [{ data: "desc" }, { criadoEm: "desc" }], include: { usuario: { select: { nome: true } } } },
      lancamentos: { where: { status: { not: "CANCELADO" } }, orderBy: { vencimento: "desc" } },
    },
  });
  if (!caso) notFound();
  const podeEditar = podeEditarProcesso(usuario.perfil, usuario.id, caso.responsavelId);
  const podeAgendar = pode(usuario.perfil, "prazos:criar");
  const ehSocio = pode(usuario.perfil, "processos:editar_todos");
  const [advogados, usuarios, clientes] = await Promise.all([
    listarAdvogados(),
    listarUsuariosAtivos(),
    podeEditar ? db.cliente.findMany({ where: { ehCliente: true }, select: { id: true, nome: true }, orderBy: { nome: "asc" } }) : [],
  ]);

  const ts = resumirTimesheet(caso.apontamentos);
  const despesas = caso.lancamentos.filter((l) => l.tipo === "DESPESA");
  const honorarios = caso.lancamentos.filter((l) => l.tipo === "RECEITA");
  const soma = (ls: typeof despesas) => ls.reduce((s, l) => s + Number(l.valor), 0);
  const feitas = caso.etapas.filter((e) => e.feita).length;
  const previstas = caso.horasEstimadas ? Number(caso.horasEstimadas) * 60 : null;
  const pendentes = caso.compromissos.filter((c) => c.status === "PENDENTE");
  const concluidos = caso.compromissos.filter((c) => c.status === "CONCLUIDO").slice(-10);
  const hoje = hojeSP();
  // Um compromisso lançado para responsável e sócio aparece duas vezes na agenda; aqui, uma vez por título e data.
  const unicos = (cs: typeof pendentes) => {
    const vistos = new Map<string, (typeof cs)[number] & { pessoas: string[] }>();
    for (const c of cs) {
      const k = `${c.tipo}|${c.titulo}|${c.inicio.toISOString()}`;
      const ja = vistos.get(k);
      if (ja) ja.pessoas.push(c.responsavel.nome);
      else vistos.set(k, { ...c, pessoas: [c.responsavel.nome] });
    }
    return [...vistos.values()];
  };

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Link href="/consultivo" className="link text-sm">Consultivo</Link>
          <h1 className="text-2xl font-semibold">{caso.titulo}</h1>
          <p className="text-sm text-slate-500">
            <Link href={`/clientes/${caso.cliente.id}`} className="link">{caso.cliente.nome}</Link> · {caso.tipoServico} · {AREAS[caso.area]} ·{" "}
            {STATUS_CONSULTIVO[caso.status]} · Responsável: {caso.responsavel.nome}
          </p>
        </div>
        <Link href={`/consultivo/${caso.id}/relatorio`} className="botao-secundario">Relatório ao cliente</Link>
        <Link href={`/documentos?consultivo=${caso.id}&cliente=${caso.clienteId}`} className="botao-secundario">Gerar documento</Link>
      </div>

      <IndiceSecoes
        itens={[
          { id: "procedimento", rotulo: "Procedimento" },
          { id: "agenda-caso", rotulo: "Agenda" },
          { id: "timesheet", rotulo: "Timesheet" },
          { id: "despesas", rotulo: "Despesas" },
          { id: "agentes", rotulo: "Agentes" },
          ...(podeEditar ? [{ id: "editar", rotulo: "Editar" }] : []),
        ]}
      />

      <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="cartao">
          <p className="text-slate-500">Entrega ao cliente</p>
          <p className={`text-lg font-semibold ${caso.prazoEntrega && caso.prazoEntrega.toISOString().slice(0, 10) < hoje && !caso.concluidoEm ? "text-red-700" : ""}`}>
            {formatarData(caso.prazoEntrega) || "sem prazo"}
          </p>
        </div>
        <div className="cartao">
          <p className="text-slate-500">Horas lançadas</p>
          <p className="text-lg font-semibold">{formatarHoras(ts.total)}{previstas ? <span className="text-sm font-normal text-slate-500"> de {formatarHoras(previstas)} previstas</span> : null}</p>
          {previstas && ts.total > previstas && <p className="text-xs text-red-700">Acima do previsto</p>}
        </div>
        <div className="cartao">
          <p className="text-slate-500">{COBRANCAS[caso.cobranca]}</p>
          <p className="text-lg font-semibold">
            {caso.cobranca === "POR_HORA" ? formatarMoeda(ts.aFaturarValor) : formatarMoeda(caso.valorFixo) || "sem valor"}
          </p>
          <p className="text-xs text-slate-500">
            {caso.cobranca === "POR_HORA" ? `a faturar (${formatarHoras(ts.aFaturarMin)}) · hora ${formatarMoeda(caso.valorHora) || "sem valor"}` : "valor contratado"}
          </p>
        </div>
        <div className="cartao">
          <p className="text-slate-500">Custas e despesas</p>
          <p className="text-lg font-semibold">{formatarMoeda(soma(despesas))}</p>
          <p className="text-xs text-slate-500">reembolsáveis: {formatarMoeda(soma(despesas.filter((d) => d.reembolsavel)))}</p>
        </div>
      </div>
      {caso.descricao && <p className="cartao whitespace-pre-line text-sm text-slate-700">{caso.descricao}</p>}

      <section id="procedimento" className="cartao scroll-mt-20 space-y-3">
        <h2 className="font-semibold">Procedimento interno <span className="text-sm font-normal text-slate-500">({feitas} de {caso.etapas.length})</span></h2>
        <div className="h-2 rounded bg-slate-100"><div className="h-2 rounded bg-green-600" style={{ width: `${caso.etapas.length ? (feitas / caso.etapas.length) * 100 : 0}%` }} /></div>
        <ul className="divide-y divide-slate-100 text-sm">
          {caso.etapas.map((e) => (
            <li key={e.id} className="flex items-center justify-between gap-2 py-1.5">
              <span className={e.feita ? "text-slate-500 line-through" : ""}>{e.descricao}</span>
              <span className="flex items-center gap-2">
                {e.feita && <span className="text-xs text-slate-500">{e.feitaPor} · {formatarData(e.feitaEm)}</span>}
                {podeAgendar && (
                  <form action={alternarEtapa.bind(null, e.id)}>
                    <button className="botao-secundario px-2 py-1 text-xs">{e.feita ? "Reabrir" : "Feito"}</button>
                  </form>
                )}
              </span>
            </li>
          ))}
        </ul>
        {podeAgendar && (
          <Formulario limparAoSalvar acao={adicionarEtapa.bind(null, caso.id)} className="flex flex-wrap gap-2">
            <input name="descricao" placeholder="Outra etapa (ex.: registro na Junta Comercial, ITCMD, assinatura das partes)" className="campo min-w-48 flex-1" />
            <BotaoEnviar>Acrescentar etapa</BotaoEnviar>
          </Formulario>
        )}
      </section>

      <section id="agenda-caso" className="cartao scroll-mt-20 space-y-3">
        <h2 className="font-semibold">Agenda do caso</h2>
        <p className="text-xs text-slate-500">
          Tudo o que é agendado aqui aparece na Agenda do responsável (e do sócio, se marcado). <strong>Interno</strong> fica só no escritório;{" "}
          <strong>compartilhado</strong> também sai no relatório ao cliente.
        </p>
        <ul className="divide-y divide-slate-100 text-sm">
          {unicos(pendentes).map((c) => (
            <li key={c.id} className="flex flex-wrap items-start justify-between gap-2 py-2">
              <div>
                <span className="font-medium">{formatarQuando(c)}</span> · <span className="text-slate-500">{TIPOS_COMPROMISSO[c.tipo]}</span> · {c.titulo}
                <span className={`ml-2 rounded px-1.5 py-0.5 text-xs ${c.compartilhadoCliente ? "bg-blue-100 text-blue-800" : "bg-slate-100 text-slate-700"}`}>
                  {c.compartilhadoCliente ? "Compartilhado com o cliente" : "Interno"}
                </span>
                <p className="text-xs text-slate-500">{c.pessoas.join(" e ")}</p>
              </div>
              {podeAgendar && (
                <div className="flex gap-1">
                  <form action={alternarCompartilhamento.bind(null, c.id)}>
                    <button className="botao-secundario px-2 py-1 text-xs">{c.compartilhadoCliente ? "Tornar interno" : "Compartilhar"}</button>
                  </form>
                  <form action={concluir.bind(null, c.id)}><button className="botao-secundario px-2 py-1 text-xs">Concluir</button></form>
                </div>
              )}
            </li>
          ))}
          {pendentes.length === 0 && <li className="py-2 text-slate-500">Nada pendente.</li>}
        </ul>
        {concluidos.length > 0 && (
          <details className="text-sm">
            <summary className="cursor-pointer text-slate-600">Concluídos ({concluidos.length})</summary>
            <ul className="mt-1 space-y-1 text-slate-500">
              {unicos(concluidos).map((c) => <li key={c.id}>{formatarQuando(c)} · {c.titulo}</li>)}
            </ul>
          </details>
        )}
        {podeAgendar && (
          <Formulario limparAoSalvar acao={agendarNoConsultivo.bind(null, caso.id)} className="grid gap-3 rounded-md border border-slate-200 p-3 md:grid-cols-3">
            <div>
              <label className="rotulo" htmlFor="ag-tipo">Tipo</label>
              <select id="ag-tipo" name="tipo" defaultValue="TAREFA" className="campo">
                <option value="PRAZO">Prazo interno</option>
                <option value="TAREFA">Providência</option>
                <option value="LEMBRETE">Lembrete</option>
                <option value="REUNIAO">Reunião</option>
              </select>
            </div>
            <div className="md:col-span-2">
              <label className="rotulo" htmlFor="ag-titulo">Título</label>
              <input id="ag-titulo" name="titulo" required placeholder="Ex.: Enviar minuta do acordo de sócios" className="campo" />
            </div>
            <div>
              <label className="rotulo" htmlFor="ag-data">Data</label>
              <input id="ag-data" name="data" type="date" required className="campo" />
            </div>
            <div>
              <label className="rotulo" htmlFor="ag-hora">Hora (não vale para prazo)</label>
              <input id="ag-hora" name="hora" type="time" defaultValue="09:00" className="campo" />
            </div>
            <div>
              <label className="rotulo" htmlFor="ag-resp">Responsável</label>
              <select id="ag-resp" name="responsavelId" defaultValue={caso.responsavelId} className="campo">
                {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
              </select>
            </div>
            <div className="md:col-span-3">
              <label className="rotulo" htmlFor="ag-desc">Observação</label>
              <input id="ag-desc" name="descricao" className="campo" />
            </div>
            <label className="flex items-center gap-2 text-sm md:col-span-3">
              <input type="checkbox" name="compartilhadoCliente" value="1" /> Compartilhar com o cliente (sai no relatório ao cliente)
            </label>
            <label className="flex items-center gap-2 text-sm md:col-span-3">
              <input type="checkbox" name="incluirSocio" value="1" defaultChecked /> Também na agenda do sócio administrador
            </label>
            <div className="md:col-span-3"><BotaoEnviar>Agendar</BotaoEnviar></div>
          </Formulario>
        )}
      </section>

      <section id="timesheet" className="cartao scroll-mt-20 space-y-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Timesheet</h2>
          {pode(usuario.perfil, "financeiro:editar") && caso.cobranca === "POR_HORA" && ts.aFaturarMin > 0 && (
            <Formulario acao={faturarHoras.bind(null, caso.id)} className="flex items-center gap-2">
              <BotaoEnviar>Faturar {formatarHoras(ts.aFaturarMin)} ({formatarMoeda(ts.aFaturarValor)})</BotaoEnviar>
            </Formulario>
          )}
        </div>
        {caso.status !== "CANCELADO" && (
          <Formulario limparAoSalvar acao={apontarHoras.bind(null, caso.id)} className="grid gap-3 rounded-md border border-slate-200 p-3 md:grid-cols-4">
            <div>
              <label className="rotulo" htmlFor="ts-data">Data</label>
              <input id="ts-data" name="data" type="date" defaultValue={hoje} required className="campo" />
            </div>
            <div>
              <label className="rotulo" htmlFor="horas">Horas</label>
              <CampoHoras chave={caso.id} />
            </div>
            <div className="md:col-span-2">
              <label className="rotulo" htmlFor="ts-ativ">Atividade</label>
              <input id="ts-ativ" name="atividade" required placeholder="Ex.: Análise do contrato social e minuta de alteração" className="campo" />
            </div>
            {ehSocio && (
              <div>
                <label className="rotulo" htmlFor="ts-usuario">Profissional</label>
                <select id="ts-usuario" name="usuarioId" defaultValue={usuario.id} className="campo">
                  {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
                </select>
              </div>
            )}
            <label className="flex items-center gap-2 self-end text-sm">
              <input type="checkbox" name="faturavel" value="1" defaultChecked={caso.cobranca === "POR_HORA"} /> Faturável
            </label>
            <div className="self-end"><BotaoEnviar>Lançar horas</BotaoEnviar></div>
          </Formulario>
        )}
        <div className="overflow-x-auto">
          <table className="tabela">
            <thead><tr><th>Data</th><th>Profissional</th><th>Atividade</th><th className="text-right">Horas</th><th>Situação</th><th></th></tr></thead>
            <tbody>
              {caso.apontamentos.map((a) => (
                <tr key={a.id}>
                  <td>{formatarData(a.data)}</td>
                  <td>{a.usuario.nome}</td>
                  <td>{a.atividade}</td>
                  <td className="text-right">{formatarHoras(a.minutos)}</td>
                  <td className="text-xs">{a.faturadoEm ? `faturada ${formatarData(a.faturadoEm)}` : a.faturavel ? "a faturar" : "não faturável"}</td>
                  <td>
                    {!a.faturadoEm && (a.usuarioId === usuario.id || ehSocio) && (
                      <form action={excluirApontamento.bind(null, a.id)}>
                        <BotaoConfirmar mensagem="Excluir este lançamento de horas?" className="text-xs text-red-700 hover:underline">Excluir</BotaoConfirmar>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
              {caso.apontamentos.length === 0 && <tr><td colSpan={6} className="py-4 text-center text-slate-500">Nenhuma hora lançada.</td></tr>}
            </tbody>
            {caso.apontamentos.length > 0 && (
              <tfoot>
                <tr className="font-medium"><td colSpan={3}>Total (faturável: {formatarHoras(ts.faturavel)})</td><td className="text-right">{formatarHoras(ts.total)}</td><td colSpan={2}></td></tr>
              </tfoot>
            )}
          </table>
        </div>
        {honorarios.length > 0 && (
          <p className="text-xs text-slate-500">
            Honorários lançados no financeiro: {honorarios.map((h) => `${formatarData(h.vencimento)} ${formatarMoeda(h.valor)} (${h.status === "PAGO" ? "recebido" : "a receber"})`).join("; ")}
          </p>
        )}
      </section>

      <section id="despesas" className="cartao scroll-mt-20 space-y-3">
        <h2 className="font-semibold">Custas e despesas</h2>
        {podeAgendar && (
          <Formulario limparAoSalvar acao={lancarDespesa.bind(null, caso.id)} className="grid gap-3 rounded-md border border-slate-200 p-3 md:grid-cols-4">
            <div>
              <label className="rotulo" htmlFor="d-data">Data</label>
              <input id="d-data" name="data" type="date" defaultValue={hoje} required className="campo" />
            </div>
            <div>
              <label className="rotulo" htmlFor="d-tipo">Tipo</label>
              <select id="d-tipo" name="subtipo" className="campo">
                {TIPOS_DESPESA.map((t) => <option key={t}>{t}</option>)}
              </select>
            </div>
            <div>
              <label className="rotulo" htmlFor="d-desc">Descrição</label>
              <input id="d-desc" name="descricao" placeholder="Ex.: Certidão de matrícula" className="campo" />
            </div>
            <div>
              <label className="rotulo" htmlFor="d-valor">Valor</label>
              <input id="d-valor" name="valor" inputMode="decimal" required placeholder="R$" className="campo" />
            </div>
            <label className="flex items-center gap-2 text-sm md:col-span-2">
              <input type="checkbox" name="reembolsavel" value="1" defaultChecked /> Reembolsável pelo cliente
            </label>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" name="paga" value="1" /> Já paga
            </label>
            <div><BotaoEnviar>Lançar despesa</BotaoEnviar></div>
          </Formulario>
        )}
        <div className="overflow-x-auto">
          <table className="tabela">
            <thead><tr><th>Data</th><th>Tipo</th><th>Descrição</th><th className="text-right">Valor</th><th>Situação</th></tr></thead>
            <tbody>
              {despesas.map((d) => (
                <tr key={d.id}>
                  <td>{formatarData(d.vencimento)}</td>
                  <td>{d.subtipo}</td>
                  <td>{d.descricao}{d.reembolsavel && <span className="block text-xs text-slate-500">reembolsável{d.statusReembolso ? `: ${d.statusReembolso}` : ""}</span>}</td>
                  <td className="text-right">{formatarMoeda(d.valor)}</td>
                  <td>{d.status === "PAGO" ? `paga ${formatarData(d.pagamento)}` : "a pagar"}</td>
                </tr>
              ))}
              {despesas.length === 0 && <tr><td colSpan={5} className="py-4 text-center text-slate-500">Nenhuma despesa lançada.</td></tr>}
            </tbody>
          </table>
        </div>
        <p className="text-xs text-slate-500">As despesas também aparecem no Financeiro (contas a pagar e reembolsos do cliente).</p>
      </section>

      {pode(usuario.perfil, "financeiro:ver") && <ListaCalculos onde={{ consultivoId: caso.id }} novo={`consultivo=${caso.id}`} />}

      <PainelAgentes
        tipo="consultivo"
        id={caso.id}
        area={caso.area}
        dica={[caso.tipoServico, caso.titulo].join(" ")}
        agentes={caso.agentes}
        notebookUrl={caso.notebookUrl}
        podeEditar={podeEditar}
        usuario={usuario}
      />

      {podeEditar && (
        <Formulario id="editar" acao={editarConsultivo.bind(null, caso.id)} className="cartao scroll-mt-20 space-y-4">
          <h2 className="font-semibold">Editar caso</h2>
          <CamposConsultivo
            caso={caso}
            clientes={clientes}
            advogados={ehSocio ? advogados : advogados.filter((a) => a.id === caso.responsavelId)}
            responsavelPadrao={caso.responsavelId}
          />
          <BotaoEnviar>Salvar alterações</BotaoEnviar>
        </Formulario>
      )}

      {podeEditar && <ExcluirCaso id={caso.id} titulo={caso.titulo} />}
    </div>
  );
}

async function ExcluirCaso({ id, titulo }: { id: string; titulo: string }) {
  const [impactos, duplo] = await Promise.all([impactosConsultivo(id), duploComandoAtivo("casos")]);
  return (
    <section className="cartao space-y-2" data-excluir-caso>
      <h2 className="font-semibold text-red-800">Excluir caso</h2>
      <ExcluirComDuploComando
        acao={excluirConsultivo.bind(null, id)}
        rotulo="Excluir caso"
        descricao={titulo}
        exigeDuplo={duplo}
        {...impactos}
      />
    </section>
  );
}
