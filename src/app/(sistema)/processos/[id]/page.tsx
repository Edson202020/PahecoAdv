import Link from "next/link";
import { IndiceSecoes } from "@/components/IndiceSecoes";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { usuarioAtual } from "@/lib/auth";
import { pode, podeEditarProcesso } from "@/lib/permissoes";
import { listarAdvogados, listarClientesResumo, listarUsuariosAtivos } from "@/lib/consultas";
import { formatarHoras } from "@/lib/consultivo";
import { ListaCalculos } from "@/components/ListaCalculos";
import { PainelAgentes } from "@/components/PainelAgentes";
import { BotaoConfirmar } from "@/components/BotaoConfirmar";
import { CampoHoras } from "@/app/(sistema)/consultivo/CampoHoras";
import { excluirApontamento } from "@/app/(sistema)/consultivo/acoes";
import { AREAS, STATUS_HONORARIO, STATUS_PROCESSO, TIPOS_CASO, TIPOS_COMPROMISSO } from "@/lib/rotulos";
import { formatarData, formatarMoeda, formatarQuando, hojeSP } from "@/lib/formatos";
import { Formulario } from "@/components/Formulario";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { CamposProcesso } from "../CamposProcesso";
import { adicionarAndamento, apontarHorasProcesso, editarProcesso, excluirProcesso, vincularCliente } from "../acoes";
import { ExcluirComDuploComando } from "@/components/ExcluirComDuploComando";
import { duploComandoAtivo, impactosProcesso } from "@/lib/exclusoes";

// A reunião de agentes pode levar alguns minutos.
export const maxDuration = 300;

export default async function DetalheProcesso({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usuario = await usuarioAtual();
  const processo = await db.processo.findUnique({
    where: { id },
    include: {
      responsavel: { select: { nome: true } },
      clientes: { include: { cliente: { select: { id: true, nome: true } } }, orderBy: { principal: "desc" } },
      andamentos: { orderBy: [{ data: "desc" }, { criadoEm: "desc" }], take: 100 },
      _count: { select: { andamentos: true } },
      compromissos: { where: { status: "PENDENTE" }, orderBy: { inicio: "asc" }, include: { responsavel: { select: { nome: true } } } },
      apontamentos: { orderBy: [{ data: "desc" }, { criadoEm: "desc" }], take: 100, include: { usuario: { select: { nome: true } } } },
    },
  });
  if (!processo) notFound();
  const podeEditar = podeEditarProcesso(usuario.perfil, usuario.id, processo.responsavelId);
  const verFinanceiro = pode(usuario.perfil, "financeiro:ver");
  const [honorarios, lancamentos] = verFinanceiro
    ? await Promise.all([
        // Honorários já lançados aparecem na tabela de lançamentos; aqui só os demais (ex.: percentuais de êxito).
        db.honorario.findMany({ where: { processoId: id, lancamentoId: null }, orderBy: { vencimento: "desc" } }),
        db.lancamento.findMany({ where: { processoId: id, status: { not: "CANCELADO" } }, orderBy: { vencimento: "desc" }, take: 50 }),
      ])
    : [[], []];
  const [advogados, clientes] = podeEditar ? await Promise.all([listarAdvogados(), listarClientesResumo()]) : [[], []];
  const usuarios = await listarUsuariosAtivos();

  return (
    <div className="max-w-4xl space-y-6">
      <div>
        <Link href="/processos" className="link text-sm">Processos</Link>
        <h1 className="text-2xl font-semibold">{processo.titulo}</h1>
        <p className="text-sm text-slate-500">
          {processo.numeroCnj ?? processo.numeroAlternativo ?? "Sem número"} · {TIPOS_CASO[processo.tipo]} · {AREAS[processo.area]} · {STATUS_PROCESSO[processo.status]} · Responsável: {processo.responsavel.nome}
        </p>
      </div>

      <IndiceSecoes
        itens={[
          { id: "dados", rotulo: "Dados" },
          { id: "prazos", rotulo: "Prazos" },
          ...(verFinanceiro && (honorarios.length > 0 || lancamentos.length > 0) ? [{ id: "financeiro", rotulo: "Financeiro" }] : []),
          { id: "timesheet", rotulo: "Timesheet" },
          { id: "agentes", rotulo: "Agentes" },
          { id: "andamentos", rotulo: "Andamentos" },
          ...(podeEditar ? [{ id: "editar", rotulo: "Editar" }] : []),
        ]}
      />

      <div className="grid gap-4 md:grid-cols-2">
        <section id="dados" className="cartao scroll-mt-20 space-y-1 text-sm">
          <h2 className="mb-2 font-semibold">Dados</h2>
          <p>Tribunal: {processo.tribunal ?? "não informado"}</p>
          <p>Vara: {processo.vara ?? "não informada"}</p>
          <p>Comarca: {processo.comarca ?? "não informada"}</p>
          <p>Parte contrária: {processo.parteContraria ?? "não informada"}</p>
          <p>Valor da causa: {formatarMoeda(processo.valorCausa) || "não informado"}</p>
          <p>Distribuição: {formatarData(processo.dataDistribuicao) || "não informada"}</p>
          {processo.instancia && <p>Instância: {processo.instancia}ª</p>}
          {processo.tipoAcao && <p>Tipo de ação: {processo.tipoAcao}</p>}
          {processo.pasta && <p>Pasta: {processo.pasta}</p>}
          {processo.dataEncerramento && <p>Encerramento: {formatarData(processo.dataEncerramento)}</p>}
          <p className="pt-1"><Link href={`/documentos?processo=${processo.id}`} className="link">Gerar documento</Link></p>
          {processo.url && <p><a href={processo.url} target="_blank" rel="noreferrer" className="link">Abrir no site do tribunal</a></p>}
          {processo.observacoes && <p className="whitespace-pre-line pt-2 text-slate-600">{processo.observacoes}</p>}
        </section>
        <section className="cartao space-y-2 text-sm">
          <h2 className="font-semibold">Clientes</h2>
          <ul>
            {processo.clientes.filter((c) => c.ehCliente).map((c) => (
              <li key={c.clienteId}>
                <Link href={`/clientes/${c.cliente.id}`} className="link">{c.cliente.nome}</Link>
                {c.polo && <span className="text-slate-500"> · {c.polo}</span>}
              </li>
            ))}
          </ul>
          {processo.clientes.some((c) => !c.ehCliente) && (
            <>
              <h3 className="pt-2 font-semibold">Outras partes</h3>
              <ul>
                {processo.clientes.filter((c) => !c.ehCliente).map((c) => (
                  <li key={c.clienteId}>
                    <Link href={`/clientes/${c.cliente.id}`} className="link">{c.cliente.nome}</Link>
                    {c.polo && <span className="text-slate-500"> · {c.polo}</span>}
                  </li>
                ))}
              </ul>
            </>
          )}
          {podeEditar && (
            <Formulario limparAoSalvar acao={vincularCliente.bind(null, processo.id)} className="flex flex-wrap gap-2">
              <select name="clienteId" className="campo min-w-0 flex-1 basis-48" defaultValue="">
                <option value="">Vincular cliente...</option>
                {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
              </select>
              <input name="polo" placeholder="Polo" className="campo w-28" />
              <BotaoEnviar>Vincular</BotaoEnviar>
            </Formulario>
          )}
        </section>
      </div>

      <section id="prazos" className="cartao scroll-mt-20 space-y-2">
        <div className="flex items-center justify-between">
          <h2 className="font-semibold">Prazos e compromissos pendentes</h2>
          {pode(usuario.perfil, "prazos:criar") && (
            <Link href={`/agenda/novo?processo=${processo.id}`} className="link text-sm">Novo prazo ou compromisso</Link>
          )}
        </div>
        <ul className="space-y-1 text-sm">
          {processo.compromissos.map((c) => (
            <li key={c.id}>
              <span className="font-medium">{formatarQuando(c)}</span> · {TIPOS_COMPROMISSO[c.tipo]}: {c.titulo}
              <span className="text-slate-500"> · {c.responsavel.nome}{c.tipo === "PRAZO" && !c.confirmado ? " · aguardando confirmação" : ""}</span>
            </li>
          ))}
          {processo.compromissos.length === 0 && <li className="text-slate-500">Nada pendente.</li>}
        </ul>
      </section>

      {verFinanceiro && (honorarios.length > 0 || lancamentos.length > 0) && (
        <section id="financeiro" className="cartao scroll-mt-20 space-y-3 text-sm">
          <h2 className="font-semibold">Honorários e financeiro</h2>
          {honorarios.length > 0 && (
            <ul className="space-y-1">
              {honorarios.map((h) => (
                <li key={h.id}>
                  {h.vencimento && <span className="font-medium">{formatarData(h.vencimento)} · </span>}
                  {h.descricao} · {h.tipo === "PERCENTUAL" ? (h.percentual != null ? `${h.percentual}%` : "percentual não informado") : formatarMoeda(h.valor)}
                  <span className="text-slate-500"> · {STATUS_HONORARIO[h.status]}</span>
                </li>
              ))}
            </ul>
          )}
          {lancamentos.length > 0 && (
            <div className="overflow-x-auto"><table className="tabela">
              <thead><tr><th>Vencimento</th><th>Lançamento</th><th className="text-right">Valor</th><th>Situação</th></tr></thead>
              <tbody>
                {lancamentos.map((l) => (
                  <tr key={l.id}>
                    <td>{formatarData(l.vencimento)}</td>
                    <td>{l.descricao}<span className="block text-xs text-slate-500">{l.subtipo}{l.reembolsavel ? " · reembolsável" : ""}</span></td>
                    <td className={`text-right ${l.tipo === "DESPESA" ? "text-red-700" : "text-green-700"}`}>{l.tipo === "DESPESA" ? "- " : ""}{formatarMoeda(l.valor)}</td>
                    <td>{l.status === "PAGO" ? `pago ${formatarData(l.pagamento)}` : "em aberto"}</td>
                  </tr>
                ))}
              </tbody>
            </table></div>
          )}
        </section>
      )}

      <section id="timesheet" className="cartao scroll-mt-20 space-y-3">
        <h2 className="font-semibold">Timesheet</h2>
        <Formulario limparAoSalvar acao={apontarHorasProcesso.bind(null, processo.id)} className="grid gap-3 rounded-md border border-slate-200 p-3 md:grid-cols-4">
          <div>
            <label className="rotulo" htmlFor="ts-data">Data</label>
            <input id="ts-data" name="data" type="date" defaultValue={hojeSP()} required className="campo" />
          </div>
          <div>
            <label className="rotulo" htmlFor="horas">Horas</label>
            <CampoHoras chave={`p-${processo.id}`} />
          </div>
          <div className="md:col-span-2">
            <label className="rotulo" htmlFor="ts-ativ">Atividade</label>
            <input id="ts-ativ" name="atividade" required placeholder="Ex.: Elaboração da contestação" className="campo" />
          </div>
          {pode(usuario.perfil, "processos:editar_todos") && (
            <div>
              <label className="rotulo" htmlFor="ts-usuario">Profissional</label>
              <select id="ts-usuario" name="usuarioId" defaultValue={usuario.id} className="campo">
                {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
              </select>
            </div>
          )}
          <div>
            <label className="rotulo" htmlFor="ts-valor">Valor da hora (opcional)</label>
            <input id="ts-valor" name="valorHora" inputMode="decimal" placeholder="R$" className="campo" />
          </div>
          <label className="flex items-center gap-2 self-end text-sm">
            <input type="checkbox" name="faturavel" value="1" defaultChecked /> Faturável
          </label>
          <div className="self-end"><BotaoEnviar>Lançar horas</BotaoEnviar></div>
        </Formulario>
        {processo.apontamentos.length > 0 && (
          <div className="overflow-x-auto"><table className="tabela text-sm">
            <thead><tr><th>Data</th><th>Profissional</th><th>Atividade</th><th className="text-right">Horas</th><th>Situação</th><th></th></tr></thead>
            <tbody>
              {processo.apontamentos.map((a) => (
                <tr key={a.id}>
                  <td>{formatarData(a.data)}</td><td>{a.usuario.nome}</td><td>{a.atividade}</td>
                  <td className="text-right">{formatarHoras(a.minutos)}</td>
                  <td className="text-xs">{a.faturadoEm ? `faturada ${formatarData(a.faturadoEm)}` : a.faturavel ? "a faturar" : "não faturável"}</td>
                  <td>
                    {!a.faturadoEm && !a.calculoId && (a.usuarioId === usuario.id || pode(usuario.perfil, "processos:editar_todos")) && (
                      <form action={excluirApontamento.bind(null, a.id)}>
                        <BotaoConfirmar mensagem="Excluir este lançamento de horas?" className="text-xs text-red-700 hover:underline">Excluir</BotaoConfirmar>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
            </tbody>
            <tfoot><tr className="font-medium"><td colSpan={3}>Total</td><td className="text-right">{formatarHoras(processo.apontamentos.reduce((s, a) => s + a.minutos, 0))}</td><td colSpan={2}></td></tr></tfoot>
          </table></div>
        )}
      </section>

      {verFinanceiro && <ListaCalculos onde={{ processoId: processo.id }} novo={`processo=${processo.id}`} />}

      <PainelAgentes
        tipo="processo"
        id={processo.id}
        area={processo.area}
        dica={[processo.tipoAcao, processo.titulo].filter(Boolean).join(" ")}
        agentes={processo.agentes}
        notebookUrl={processo.notebookUrl}
        podeEditar={podeEditar}
        usuario={usuario}
      />

      <section id="andamentos" className="cartao scroll-mt-20 space-y-3">
        <h2 className="font-semibold">
          Andamentos
          {processo._count.andamentos > 100 && <span className="text-sm font-normal text-slate-500"> (100 mais recentes de {processo._count.andamentos})</span>}
        </h2>
        {pode(usuario.perfil, "prazos:criar") && (
          <Formulario limparAoSalvar acao={adicionarAndamento.bind(null, processo.id)} className="flex flex-wrap gap-2">
            <input type="date" name="data" defaultValue={hojeSP()} className="campo w-auto" />
            <input name="descricao" placeholder="Descrição do andamento" className="campo min-w-48 flex-1" />
            <BotaoEnviar>Registrar</BotaoEnviar>
          </Formulario>
        )}
        <ul className="divide-y divide-slate-100 text-sm">
          {processo.andamentos.map((a) => (
            <li key={a.id} className="py-2">
              <span className="font-medium">{formatarData(a.data)}</span>
              <span className="text-xs text-slate-400"> {a.tipo ?? (a.origem !== "MANUAL" ? a.origem : "")}</span>
              <p className="whitespace-pre-line">{a.descricao}</p>
            </li>
          ))}
          {processo.andamentos.length === 0 && <li className="py-2 text-slate-500">Nenhum andamento registrado.</li>}
        </ul>
      </section>

      {podeEditar && (
        <Formulario id="editar" acao={editarProcesso.bind(null, processo.id)} className="cartao scroll-mt-20 space-y-4">
          <h2 className="font-semibold">Editar dados do processo</h2>
          <CamposProcesso
            processo={processo}
            advogados={pode(usuario.perfil, "processos:editar_todos") ? advogados : advogados.filter((a) => a.id === usuario.id)}
            responsavelPadrao={processo.responsavelId}
          />
          <BotaoEnviar>Salvar alterações</BotaoEnviar>
        </Formulario>
      )}

      {podeEditar && <ExcluirProcesso id={processo.id} titulo={processo.titulo} />}
    </div>
  );
}

async function ExcluirProcesso({ id, titulo }: { id: string; titulo: string }) {
  const [impactos, duplo] = await Promise.all([impactosProcesso(id), duploComandoAtivo("processos")]);
  return (
    <section className="cartao space-y-2" data-excluir-processo>
      <h2 className="font-semibold text-red-800">Excluir processo</h2>
      <ExcluirComDuploComando
        acao={excluirProcesso.bind(null, id)}
        rotulo="Excluir processo"
        descricao={titulo}
        exigeDuplo={duplo}
        {...impactos}
      />
    </section>
  );
}
