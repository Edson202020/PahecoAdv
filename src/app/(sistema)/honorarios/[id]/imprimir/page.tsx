import { notFound, redirect } from "next/navigation";
import Link from "next/link";
import { db } from "@/lib/db";
import { usuarioAtual } from "@/lib/auth";
import { pode } from "@/lib/permissoes";
import { formatarData, formatarMoeda, hojeSP } from "@/lib/formatos";
import { TIPOS_ITEM, horasDecimais, parcelar, subtotal, totalizar } from "@/lib/calculo-honorarios";
import { Timbrado } from "@/components/Timbrado";
import { Imprimir } from "@/app/(sistema)/consultivo/[id]/relatorio/Imprimir";

export default async function ImprimirCalculo({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usuario = await usuarioAtual();
  if (!pode(usuario.perfil, "financeiro:ver")) redirect("/");
  const c = await db.calculoHonorarios.findUnique({
    where: { id },
    include: {
      itens: { orderBy: { ordem: "asc" } },
      cliente: { select: { nome: true } },
      processo: { select: { titulo: true, numeroCnj: true } },
      consultivo: { select: { titulo: true } },
      elaboradoPor: { select: { nome: true, oab: true } },
    },
  });
  if (!c) notFound();
  const t = totalizar(c.itens, c.desconto);
  const hoje = new Date(`${hojeSP()}T00:00:00Z`);
  const parcelas = t.honorariosLiquidos > 0 ? parcelar(t.honorariosLiquidos, c.parcelas, c.primeiroVencimento ?? hoje) : [];

  return (
    <div className="max-w-3xl space-y-4 text-sm">
      <div className="flex items-center justify-between print:hidden">
        <Link href={`/honorarios/${c.id}`} className="link">Voltar ao cálculo</Link>
        <Imprimir />
      </div>
      <Timbrado usuarioId={c.elaboradoPorId} onde="cabecalho" />
      <header>
        <p className="text-xs uppercase tracking-wide text-slate-500">Pachecos Advogados Associados · Proposta de honorários</p>
        <h1 className="text-xl font-semibold">{c.titulo}</h1>
        <p>Cliente: <strong>{c.cliente.nome}</strong>{c.processo && <> · Processo: {c.processo.numeroCnj ?? c.processo.titulo}</>}{c.consultivo && <> · Caso: {c.consultivo.titulo}</>}</p>
        <p>Emitida em {formatarData(hoje)}{c.validade && <> · <strong>Válida até {formatarData(c.validade)}</strong></>}</p>
      </header>
      <table className="tabela">
        <thead><tr><th>Item</th><th>Descrição</th><th className="text-right">Quantidade</th><th className="text-right">Valor unitário</th><th className="text-right">Subtotal</th></tr></thead>
        <tbody>
          {c.itens.map((i) => (
            <tr key={i.id}>
              <td>{TIPOS_ITEM[i.tipo]}</td><td>{i.descricao}</td>
              <td className="text-right">{i.tipo === "HORAS" ? horasDecimais(i.quantidade) : i.quantidade.toString().replace(".", ",")}</td>
              <td className="text-right">{formatarMoeda(i.valorUnitario)}</td><td className="text-right">{formatarMoeda(subtotal(i))}</td>
            </tr>
          ))}
        </tbody>
        <tfoot>
          <tr><td colSpan={4}>Honorários{t.horas ? ` (${horasDecimais(t.horas)} técnicas)` : ""}</td><td className="text-right">{formatarMoeda(t.honorarios)}</td></tr>
          {t.desconto > 0 && <tr><td colSpan={4}>Desconto</td><td className="text-right">- {formatarMoeda(t.desconto)}</td></tr>}
          <tr><td colSpan={4}>Custos, deslocamentos e despesas</td><td className="text-right">{formatarMoeda(t.custos)}</td></tr>
          <tr className="font-semibold"><td colSpan={4}>Total</td><td className="text-right">{formatarMoeda(t.total)}</td></tr>
        </tfoot>
      </table>
      {parcelas.length > 1 && (
        <p>Honorários em {parcelas.length} parcelas: {parcelas.map((p) => `${formatarData(p.vencimento)} ${formatarMoeda(p.valor)}`).join("; ")}.</p>
      )}
      {c.observacoes && <p className="whitespace-pre-line">{c.observacoes}</p>}
      <p className="pt-8">{c.elaboradoPor.nome}{c.elaboradoPor.oab ? `, OAB ${c.elaboradoPor.oab}` : ""}</p>
      <Timbrado usuarioId={c.elaboradoPorId} onde="rodape" />
    </div>
  );
}
