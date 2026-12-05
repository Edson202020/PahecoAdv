import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { exigir } from "@/lib/auth";
import { formatarDataHora, formatarMoeda } from "@/lib/formatos";
import { Formulario } from "@/components/Formulario";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { CamposLeilao } from "../CamposLeilao";
import { editarLeilao, excluirLeilao, lancarNaAgenda } from "../acoes";
import { opcoesLeilao } from "../opcoes";
import { STATUS_LEILAO } from "../rotulos";
import { BotaoConfirmar } from "@/components/BotaoConfirmar";

export default async function PaginaLeilao({ params }: { params: Promise<{ id: string }> }) {
  const usuario = await exigir("leiloes:gerenciar");
  const { id } = await params;
  const [l, opcoes] = await Promise.all([
    db.leilao.findUnique({ where: { id }, include: { processo: { select: { id: true, titulo: true, numeroCnj: true } }, cliente: { select: { id: true, nome: true } } } }),
    opcoesLeilao(),
  ]);
  if (!l) notFound();
  const agendados = await db.compromisso.count({ where: { titulo: { endsWith: `: ${l.titulo}` }, inicio: { in: [l.data1, l.data2].filter((d): d is Date => !!d) } } });

  return (
    <div className="max-w-5xl space-y-4">
      <Link href="/leiloes" className="link text-sm">← Voltar aos leilões</Link>
      <div className="flex flex-wrap items-start justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">{l.titulo}</h1>
          <p className="text-sm text-slate-500">
            {STATUS_LEILAO[l.status]} · leilão de {l.direitos ? "direitos" : "propriedade"}
            {l.cliente && <> · <Link href={`/clientes/${l.cliente.id}`} className="link">{l.cliente.nome}</Link></>}
            {l.processo && <> · <Link href={`/processos/${l.processo.id}`} className="link">{l.processo.numeroCnj ?? l.processo.titulo}</Link></>}
          </p>
        </div>
        {l.site && <a href={l.site} target="_blank" rel="noreferrer" className="botao-secundario">Abrir site do leilão</a>}
      </div>

      <section className="cartao grid gap-2 text-sm md:grid-cols-3">
        <p><span className="block text-xs text-slate-500">1º leilão</span>{l.data1 ? formatarDataHora(l.data1) : "sem data"}{l.minimo1 && <> · mínimo {formatarMoeda(l.minimo1)}</>}</p>
        <p><span className="block text-xs text-slate-500">2º leilão</span>{l.data2 ? formatarDataHora(l.data2) : "sem data"}{l.minimo2 && <> · mínimo {formatarMoeda(l.minimo2)}</>}</p>
        <div>
          {(l.data1 || l.data2) && (agendados ? (
            <p className="text-green-700">Datas lançadas na agenda.</p>
          ) : (
            <form action={lancarNaAgenda.bind(null, l.id)}><button className="botao">Lançar datas na agenda</button></form>
          ))}
        </div>
        {l.direitos && <p className="rounded border border-amber-200 bg-amber-50 p-2 text-amber-800 md:col-span-3">Leilão de direitos: a arrematação não transfere, por si só, a propriedade plena. Confira no edital quais direitos são alienados.</p>}
        {l.ocupacao === "SIM" && <p className="rounded border border-amber-200 bg-amber-50 p-2 text-amber-800 md:col-span-3">Imóvel ocupado{l.ocupante && ` por ${l.ocupante}`}{l.condicaoOcupante && ` (${l.condicaoOcupante})`}. Considere prazo e custo da imissão na posse.</p>}
      </section>

      <Formulario acao={editarLeilao.bind(null, l.id)}>
        <CamposLeilao
          leilao={l}
          {...opcoes}
          cliente={l.cliente}
          processo={l.processo && { id: l.processo.id, nome: l.processo.numeroCnj ? `${l.processo.numeroCnj} · ${l.processo.titulo}` : l.processo.titulo }}
          usuarioPadrao={usuario.id}
        />
        <BotaoEnviar>Salvar alterações</BotaoEnviar>
      </Formulario>

      <form action={excluirLeilao.bind(null, l.id)} className="pt-2">
        <BotaoConfirmar mensagem="Excluir este leilão? A ação não pode ser desfeita." className="text-sm text-red-700 underline">Excluir leilão</BotaoConfirmar>
      </form>
    </div>
  );
}
