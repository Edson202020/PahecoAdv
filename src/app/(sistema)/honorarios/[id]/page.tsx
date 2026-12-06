import Link from "next/link";
import { notFound, redirect } from "next/navigation";
import { db } from "@/lib/db";
import { usuarioAtual } from "@/lib/auth";
import { pode } from "@/lib/permissoes";
import { formatarData, formatarDataHora, formatarMoeda, hojeSP, paraCampoData } from "@/lib/formatos";
import { FORMAS_APROVACAO, STATUS_CALCULO, TIPOS_ITEM, horasDecimais, parcelar, subtotal, totalizar } from "@/lib/calculo-honorarios";
import { formatarHoras } from "@/lib/consultivo";
import { Formulario } from "@/components/Formulario";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { BotaoConfirmar } from "@/components/BotaoConfirmar";
import { adicionarItem, aprovar, importarTimesheet, marcarEnviado, recusar, removerItem, salvarCondicoes } from "../acoes";

export default async function DetalheCalculo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usuario = await usuarioAtual();
  if (!pode(usuario.perfil, "financeiro:ver")) redirect("/");
  const c = await db.calculoHonorarios.findUnique({
    where: { id },
    include: {
      itens: { orderBy: { ordem: "asc" } },
      cliente: { select: { id: true, nome: true } },
      processo: { select: { id: true, titulo: true } },
      consultivo: { select: { id: true, titulo: true, valorHora: true } },
      elaboradoPor: { select: { nome: true } },
      registradoPor: { select: { nome: true } },
      lancamentos: { orderBy: { vencimento: "asc" } },
    },
  });
  if (!c) notFound();
  const aberto = c.status === "RASCUNHO" || c.status === "ENVIADO";
  const t = totalizar(c.itens, c.desconto);
  const hoje = hojeSP();
  const previa = t.honorariosLiquidos > 0 ? parcelar(t.honorariosLiquidos, c.parcelas, c.primeiroVencimento ?? new Date(`${hoje}T00:00:00Z`)) : [];
  // Horas do timesheet da pasta ainda não cobradas nem importadas.
  const pendentes =
    aberto && (c.processoId || c.consultivoId)
      ? await db.apontamento.findMany({
          where: {
            OR: [...(c.processoId ? [{ processoId: c.processoId }] : []), ...(c.consultivoId ? [{ consultivoId: c.consultivoId }] : [])],
            faturavel: true,
            faturadoEm: null,
            calculoId: null,
            id: { notIn: (await db.itemCalculo.findMany({ where: { apontamentoId: { not: null } }, select: { apontamentoId: true } })).map((i) => i.apontamentoId!) },
          },
          select: { minutos: true, valorHora: true },
        })
      : [];
  const minPendentes = pendentes.reduce((s, a) => s + a.minutos, 0);
  const valorHoraPadrao = c.consultivo?.valorHora?.toString().replace(".", ",") ?? "";

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <Link href="/honorarios" className="link text-sm">Cálculo de honorários</Link>
          <h1 className="text-2xl font-semibold">{c.titulo}</h1>
          <p className="text-sm text-slate-500">
            <Link href={`/clientes/${c.cliente.id}`} className="link">{c.cliente.nome}</Link>
            {c.processo && <> · <Link href={`/processos/${c.processo.id}`} className="link">{c.processo.titulo}</Link></>}
            {c.consultivo && <> · <Link href={`/consultivo/${c.consultivo.id}`} className="link">Consultivo: {c.consultivo.titulo}</Link></>}
            {" "}· {STATUS_CALCULO[c.status]} · Elaborado por {c.elaboradoPor.nome}
          </p>
        </div>
        <div className="flex gap-2">
          <Link href={`/honorarios/${c.id}/imprimir`} className="botao-secundario">Proposta para o cliente</Link>
          {c.status === "RASCUNHO" && (
            <form action={marcarEnviado.bind(null, c.id)}><button className="botao-secundario">Marcar como enviado</button></form>
          )}
        </div>
      </div>

      {c.status === "APROVADO" && (
        <section className="cartao border-green-300 bg-green-50 text-sm">
          <h2 className="font-semibold text-green-900">Aprovado</h2>
          <p>
            Aprovado em <strong>{formatarData(c.aprovadoEm)}</strong> por <strong>{c.aprovadoPor}</strong>
            {c.formaAprovacao && <> ({c.formaAprovacao})</>}. Registrado por <strong>{c.registradoPor?.nome}</strong> em {formatarDataHora(c.registradoEm)}.
          </p>
          {c.lancamentos.length > 0 ? (
            <ul className="mt-2 list-inside list-disc">
              {c.lancamentos.map((l) => (
                <li key={l.id}>{formatarData(l.vencimento)} · {l.descricao} · {formatarMoeda(l.valor)} · {l.status === "PAGO" ? "recebido" : "a receber"}</li>
              ))}
            </ul>
          ) : (
            <p className="mt-1 text-slate-600">Nada foi lançado no financeiro.</p>
          )}
        </section>
      )}

      <div className="grid gap-3 text-sm sm:grid-cols-2 lg:grid-cols-4">
        <div className="cartao"><p className="text-slate-500">Horas técnicas</p><p className="text-lg font-semibold">{horasDecimais(t.horas)}</p></div>
        <div className="cartao">
          <p className="text-slate-500">Honorários</p><p className="text-lg font-semibold">{formatarMoeda(t.honorariosLiquidos)}</p>
          {t.desconto > 0 && <p className="text-xs text-slate-500">desconto de {formatarMoeda(t.desconto)}</p>}
        </div>
        <div className="cartao"><p className="text-slate-500">Custos e despesas</p><p className="text-lg font-semibold">{formatarMoeda(t.custos)}</p></div>
        <div className="cartao"><p className="text-slate-500">Total</p><p className="text-lg font-semibold">{formatarMoeda(t.total)}</p></div>
      </div>

      <section className="cartao space-y-3">
        <h2 className="font-semibold">Itens</h2>
        <div className="overflow-x-auto">
          <table className="tabela">
            <thead><tr><th>Tipo</th><th>Descrição</th><th className="text-right">Quantidade</th><th className="text-right">Valor unitário</th><th className="text-right">Subtotal</th><th></th></tr></thead>
            <tbody>
              {c.itens.map((i) => (
                <tr key={i.id}>
                  <td>{TIPOS_ITEM[i.tipo]}{i.apontamentoId && <span className="block text-xs text-slate-500">do timesheet</span>}</td>
                  <td>{i.descricao}</td>
                  <td className="text-right">{i.tipo === "HORAS" ? horasDecimais(i.quantidade) : i.quantidade.toString().replace(".", ",")}</td>
                  <td className="text-right">{formatarMoeda(i.valorUnitario)}</td>
                  <td className="text-right">{formatarMoeda(subtotal(i))}</td>
                  <td>
                    {aberto && (
                      <form action={removerItem.bind(null, i.id)}>
                        <BotaoConfirmar mensagem="Remover este item?" className="text-xs text-red-700 hover:underline">Remover</BotaoConfirmar>
                      </form>
                    )}
                  </td>
                </tr>
              ))}
              {c.itens.length === 0 && <tr><td colSpan={6} className="py-4 text-center text-slate-500">Nenhum item. Inclua horas, honorário fixo, deslocamentos ou despesas.</td></tr>}
            </tbody>
          </table>
        </div>
        {aberto && (
          <>
            <Formulario limparAoSalvar acao={adicionarItem.bind(null, c.id)} className="grid gap-3 rounded-md border border-slate-200 p-3 md:grid-cols-5">
              <div>
                <label className="rotulo" htmlFor="i-tipo">Tipo</label>
                <select id="i-tipo" name="tipo" className="campo">
                  {Object.entries(TIPOS_ITEM).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
                </select>
              </div>
              <div className="md:col-span-2">
                <label className="rotulo" htmlFor="i-desc">Descrição</label>
                <input id="i-desc" name="descricao" placeholder="Ex.: Deslocamento a Campinas (km) ou taxa da Junta Comercial" className="campo" />
              </div>
              <div>
                <label className="rotulo" htmlFor="i-qtd">Quantidade (horas, km ou unidades)</label>
                <input id="i-qtd" name="quantidade" required placeholder="10 ou 1:30" className="campo" />
              </div>
              <div>
                <label className="rotulo" htmlFor="i-valor">Valor unitário</label>
                <input id="i-valor" name="valorUnitario" required inputMode="decimal" placeholder="R$" defaultValue={valorHoraPadrao} className="campo" />
              </div>
              <div className="md:col-span-5"><BotaoEnviar>Incluir item</BotaoEnviar></div>
            </Formulario>
            {(c.processoId || c.consultivoId) && (
              <Formulario acao={importarTimesheet.bind(null, c.id)} className="flex flex-wrap items-end gap-2 rounded-md bg-slate-50 p-3 text-sm">
                <p className="w-full">
                  Timesheet da pasta: <strong>{formatarHoras(minPendentes)}</strong> faturáveis pendentes em {pendentes.length} lançamento(s).
                  {pendentes.some((a) => a.valorHora == null) && " Alguns sem valor da hora: informe o padrão."}
                </p>
                <div>
                  <label className="rotulo" htmlFor="ts-valor">Valor da hora padrão</label>
                  <input id="ts-valor" name="valorHora" inputMode="decimal" defaultValue={valorHoraPadrao} placeholder="R$" className="campo w-32" />
                </div>
                <BotaoEnviar>Importar horas do timesheet</BotaoEnviar>
              </Formulario>
            )}
          </>
        )}
      </section>

      {aberto && (
        <Formulario acao={salvarCondicoes.bind(null, c.id)} className="cartao grid gap-3 md:grid-cols-3">
          <h2 className="font-semibold md:col-span-3">Condições</h2>
          <div className="md:col-span-3">
            <label className="rotulo" htmlFor="c-titulo">Título</label>
            <input id="c-titulo" name="titulo" defaultValue={c.titulo} className="campo" />
          </div>
          <div>
            <label className="rotulo" htmlFor="c-desc">Desconto nos honorários</label>
            <input id="c-desc" name="desconto" inputMode="decimal" defaultValue={Number(c.desconto) ? c.desconto.toString().replace(".", ",") : ""} placeholder="R$" className="campo" />
          </div>
          <div>
            <label className="rotulo" htmlFor="c-parc">Parcelas dos honorários</label>
            <input id="c-parc" name="parcelas" type="number" min={1} max={60} defaultValue={c.parcelas} className="campo" />
          </div>
          <div>
            <label className="rotulo" htmlFor="c-venc">Primeiro vencimento</label>
            <input id="c-venc" name="primeiroVencimento" type="date" defaultValue={paraCampoData(c.primeiroVencimento)} className="campo" />
          </div>
          <div>
            <label className="rotulo" htmlFor="c-val">Validade da proposta</label>
            <input id="c-val" name="validade" type="date" defaultValue={paraCampoData(c.validade)} className="campo" />
          </div>
          <div className="md:col-span-2">
            <label className="rotulo" htmlFor="c-obs">Observações</label>
            <input id="c-obs" name="observacoes" defaultValue={c.observacoes ?? ""} className="campo" />
          </div>
          {previa.length > 1 && (
            <p className="text-xs text-slate-600 md:col-span-3">Parcelas: {previa.map((p) => `${formatarData(p.vencimento)} ${formatarMoeda(p.valor)}`).join("; ")}</p>
          )}
          <div className="md:col-span-3"><BotaoEnviar>Salvar condições</BotaoEnviar></div>
        </Formulario>
      )}

      {aberto && (
        <section className="cartao space-y-3">
          <h2 className="font-semibold">Aprovação</h2>
          {pode(usuario.perfil, "financeiro:editar") ? (
            <Formulario acao={aprovar.bind(null, c.id)} className="grid gap-3 md:grid-cols-3">
              <div>
                <label className="rotulo" htmlFor="a-data">Data da aprovação</label>
                <input id="a-data" name="aprovadoEm" type="date" defaultValue={hoje} required className="campo" />
              </div>
              <div>
                <label className="rotulo" htmlFor="a-por">Aprovado por</label>
                <input id="a-por" name="aprovadoPor" required defaultValue={c.cliente.nome} className="campo" />
              </div>
              <div>
                <label className="rotulo" htmlFor="a-forma">Forma</label>
                <select id="a-forma" name="formaAprovacao" className="campo">
                  {FORMAS_APROVACAO.map((f) => <option key={f}>{f}</option>)}
                </select>
              </div>
              <div>
                <label className="rotulo" htmlFor="a-parc">Parcelas</label>
                <input id="a-parc" name="parcelas" type="number" min={1} max={60} defaultValue={c.parcelas} className="campo" />
              </div>
              <div>
                <label className="rotulo" htmlFor="a-venc">Primeiro vencimento</label>
                <input id="a-venc" name="primeiroVencimento" type="date" defaultValue={paraCampoData(c.primeiroVencimento) || hoje} className="campo" />
              </div>
              <label className="flex items-center gap-2 self-end text-sm">
                <input type="checkbox" name="lancarFinanceiro" value="1" defaultChecked /> Lançar no financeiro (a receber)
              </label>
              <p className="text-xs text-slate-600 md:col-span-3">
                Ao aprovar: o cálculo fica registrado na pasta com a data, quem aprovou e quem registrou; os honorários entram no
                financeiro nas parcelas acima, os custos em um lançamento de reembolso, e as horas importadas do timesheet ficam faturadas.
              </p>
              <div className="flex flex-wrap gap-2 md:col-span-3"><BotaoEnviar>Registrar aprovação</BotaoEnviar></div>
            </Formulario>
          ) : (
            <p className="text-sm text-slate-600">A aprovação é registrada pelo sócio ou pelo financeiro.</p>
          )}
          <Formulario acao={recusar.bind(null, c.id)} className="flex flex-wrap items-end gap-2 border-t border-slate-100 pt-3">
            <div className="min-w-48 flex-1">
              <label className="rotulo" htmlFor="r-motivo">Motivo da recusa (opcional)</label>
              <input id="r-motivo" name="motivo" className="campo" />
            </div>
            <button type="submit" className="botao-secundario">Registrar recusa</button>
          </Formulario>
        </section>
      )}
      {c.status === "RECUSADO" && c.observacoes && <p className="cartao whitespace-pre-line text-sm">{c.observacoes}</p>}
    </div>
  );
}
