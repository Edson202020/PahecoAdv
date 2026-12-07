import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { exigirPagina } from "@/lib/auth";
import { orgaoPorCodigo, STATUS_CERTIDAO } from "@/lib/certidoes";
import { formatarData, formatarDataHora, mascararCpfCnpj, paraCampoData } from "@/lib/formatos";
import { BotaoConfirmar } from "@/components/BotaoConfirmar";
import { atualizarItem, excluirPedido } from "../acoes";

const COR: Record<string, string> = {
  PENDENTE: "bg-slate-100 text-slate-700",
  SOLICITADA: "bg-blue-50 text-blue-800",
  NEGATIVA: "bg-green-50 text-green-800",
  POSITIVA: "bg-amber-100 text-amber-900",
  INDISPONIVEL: "bg-red-50 text-red-800",
};

export default async function PaginaPedido({ params }: { params: Promise<{ id: string }> }) {
  await exigirPagina("certidoes:solicitar");
  const { id } = await params;
  const p = await db.pedidoCertidao.findUnique({
    where: { id },
    include: { itens: { orderBy: { nome: "asc" } }, cliente: { select: { id: true, nome: true } }, solicitante: { select: { nome: true } } },
  });
  if (!p) notFound();
  const dados = (p.dados ?? {}) as Record<string, string | null>;
  const hoje = new Date();

  return (
    <div className="max-w-5xl space-y-4">
      <Link href="/certidoes" className="link text-sm">← Voltar aos pedidos</Link>
      <div>
        <h1 className="text-2xl font-semibold">{p.nome}</h1>
        <p className="text-sm text-slate-500">
          {mascararCpfCnpj(p.cpfCnpj)} · pedido em {formatarDataHora(p.criadoEm)} por {p.solicitante.nome}
          {p.cliente && <> · cliente <Link href={`/clientes/${p.cliente.id}`} className="link">{p.cliente.nome}</Link></>}
        </p>
        {p.finalidade && <p className="text-sm">Finalidade: {p.finalidade}</p>}
      </div>

      <section className="cartao text-sm">
        <h2 className="mb-2 font-semibold">Dados usados no pedido</h2>
        <dl className="grid grid-cols-[140px_1fr] gap-y-1">
          {dados.rg && (<><dt className="text-slate-500">RG</dt><dd>{dados.rg}</dd></>)}
          {dados.nascimento && (<><dt className="text-slate-500">{p.tipo === "JURIDICA" ? "Abertura" : "Nascimento"}</dt><dd>{formatarData(new Date(`${dados.nascimento}T00:00:00Z`))}</dd></>)}
          {dados.mae && (<><dt className="text-slate-500">Mãe</dt><dd>{dados.mae}</dd></>)}
          {dados.pai && (<><dt className="text-slate-500">Pai</dt><dd>{dados.pai}</dd></>)}
          {dados.endereco && (<><dt className="text-slate-500">Endereço</dt><dd>{dados.endereco}</dd></>)}
        </dl>
      </section>

      <div className="space-y-2">
        {p.itens.map((i) => {
          const orgao = orgaoPorCodigo(i.orgao);
          const vencida = i.validade && i.validade < hoje;
          return (
            <section key={i.id} className="cartao">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <p className="font-medium">{i.nome}</p>
                  {orgao?.url ? (
                    <p className="text-xs">
                      <a href={orgao.url} target="_blank" rel="noreferrer" className="link">Site para emissão</a>{" "}
                      <span className="font-bold uppercase text-red-700">CONFERIR INFORMAÇÃO NO TRIBUNAL OU LINK</span>
                    </p>
                  ) : (
                    <p className="text-xs text-slate-500">Emitir pelo site oficial do órgão.</p>
                  )}
                </div>
                <span className={`rounded px-2 py-0.5 text-xs font-semibold ${COR[i.status]}`}>{STATUS_CERTIDAO[i.status]}</span>
              </div>
              <form action={atualizarItem.bind(null, i.id)} className="mt-3 grid gap-2 text-sm md:grid-cols-[180px_1fr_150px_1fr_auto] md:items-end">
                <div>
                  <label className="rotulo" htmlFor={`s-${i.id}`}>Situação</label>
                  <select id={`s-${i.id}`} name="status" defaultValue={i.status} className="campo">
                    {Object.entries(STATUS_CERTIDAO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
                  </select>
                </div>
                <div>
                  <label className="rotulo" htmlFor={`p-${i.id}`}>Protocolo ou código de autenticidade</label>
                  <input id={`p-${i.id}`} name="protocolo" defaultValue={i.protocolo ?? ""} className="campo" />
                </div>
                <div>
                  <label className="rotulo" htmlFor={`v-${i.id}`}>Válida até</label>
                  <input id={`v-${i.id}`} name="validade" type="date" defaultValue={paraCampoData(i.validade)} className={`campo ${vencida ? "border-red-500" : ""}`} />
                </div>
                <div>
                  <label className="rotulo" htmlFor={`o-${i.id}`}>Observação</label>
                  <input id={`o-${i.id}`} name="observacao" defaultValue={i.observacao ?? ""} placeholder="Ex.: consta 1 ação de cobrança" className="campo" />
                </div>
                <button className="botao-secundario">Salvar</button>
              </form>
              {vencida && <p className="mt-1 text-xs font-semibold text-red-700">Certidão vencida em {formatarData(i.validade)}. Peça outra.</p>}
            </section>
          );
        })}
      </div>

      <form action={excluirPedido.bind(null, p.id)}>
        <BotaoConfirmar mensagem="Excluir este pedido de certidões?" className="text-sm text-red-700 underline">Excluir pedido</BotaoConfirmar>
      </form>
    </div>
  );
}
