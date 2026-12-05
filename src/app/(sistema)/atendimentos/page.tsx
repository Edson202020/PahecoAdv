import Link from "next/link";
import { db } from "@/lib/db";
import { usuarioAtual } from "@/lib/auth";
import { pode } from "@/lib/permissoes";
import { ETAPAS, NOME_ETAPA } from "@/lib/atendimentos";
import { formatarData } from "@/lib/formatos";
import { Formulario } from "@/components/Formulario";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { CamposAtendimento } from "./CamposAtendimento";
import { criarAtendimento, moverAtendimento } from "./acoes";

export default async function PaginaAtendimentos({ searchParams }: { searchParams: Promise<{ q?: string; meus?: string }> }) {
  const usuario = await usuarioAtual();
  const { q = "", meus = "" } = await searchParams;
  const podeEditar = pode(usuario.perfil, "atendimentos:editar");
  const busca = q.trim();
  const noventaDias = new Date(Date.now() - 90 * 864e5);
  const [atendimentos, usuarios, clientes] = await Promise.all([
    db.atendimento.findMany({
      where: {
        ...(meus && { usuarioId: usuario.id }),
        AND: [
          // Fechados e perdidos saem do quadro depois de 90 dias.
          { OR: [{ etapa: { notIn: ["FECHADO", "PERDIDO"] } }, { atualizadoEm: { gte: noventaDias } }] },
          ...(busca
            ? [{
                OR: [
                  { nomeContato: { contains: busca, mode: "insensitive" as const } },
                  { assunto: { contains: busca, mode: "insensitive" as const } },
                  { cliente: { nome: { contains: busca, mode: "insensitive" as const } } },
                ],
              }]
            : []),
        ],
      },
      orderBy: { data: "desc" },
      take: 500,
      include: { usuario: { select: { nome: true } }, cliente: { select: { id: true, nome: true } } },
    }),
    db.usuario.findMany({ where: { ativo: true }, orderBy: { nome: "asc" }, select: { id: true, nome: true } }),
    db.cliente.findMany({ where: { ehCliente: true }, orderBy: { nome: "asc" }, select: { id: true, nome: true }, take: 1000 }),
  ]);
  const abertos = atendimentos.filter((a) => !["FECHADO", "PERDIDO"].includes(a.etapa)).length;
  const fechados = atendimentos.filter((a) => a.etapa === "FECHADO").length;
  const perdidos = atendimentos.filter((a) => a.etapa === "PERDIDO");
  const conversao = fechados + perdidos.length ? Math.round((fechados / (fechados + perdidos.length)) * 100) : null;

  return (
    <div className="space-y-4">
      <div className="flex flex-wrap items-end justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">Atendimentos</h1>
          <p className="text-sm text-slate-500">Funil do primeiro contato ao contrato fechado. Ao fechar, converta o contato em cliente.</p>
        </div>
        <p className="text-sm text-slate-600">
          {abertos} em andamento · {fechados} fechados{conversao != null && ` · conversão de ${conversao}% (últimos 90 dias)`}
        </p>
      </div>

      <form className="flex flex-wrap gap-2">
        <input name="q" defaultValue={busca} placeholder="Buscar por nome, assunto ou cliente" className="campo max-w-md" />
        <label className="flex items-center gap-1 text-sm"><input type="checkbox" name="meus" value="1" defaultChecked={!!meus} /> Só os meus</label>
        <button className="botao-secundario">Buscar</button>
      </form>

      <div className="overflow-x-auto pb-2">
        <div className="grid min-w-[1050px] grid-cols-5 gap-3">
          {ETAPAS.map((etapa, i) => {
            const cartoes = atendimentos.filter((a) => a.etapa === etapa.id);
            return (
              <section key={etapa.id} className="rounded-lg bg-slate-100 p-2">
                <h2 className="flex justify-between px-1 py-1.5 text-xs font-semibold uppercase text-slate-600">
                  {etapa.rotulo}<span>{cartoes.length}</span>
                </h2>
                <ul className="space-y-2">
                  {cartoes.map((a) => (
                    <li key={a.id} className="rounded-md border border-slate-200 bg-white p-2.5 text-sm shadow-sm">
                      <Link href={`/atendimentos/${a.id}`} className="font-medium hover:underline">{a.cliente?.nome ?? a.nomeContato}</Link>
                      <p className="text-xs text-slate-600">{a.assunto}</p>
                      <p className="text-xs text-slate-500">
                        {formatarData(a.data)}{a.origem && ` · ${a.origem}`} · {a.usuario.nome.split(" ")[0]}
                      </p>
                      {podeEditar && (
                        <div className="mt-2 flex items-center gap-1">
                          {i > 0 && (
                            <form action={moverAtendimento.bind(null, a.id, -1)}>
                              <button aria-label={`Voltar para ${ETAPAS[i - 1].rotulo}`} title={`Voltar para ${ETAPAS[i - 1].rotulo}`} className="botao-secundario px-2 py-0.5 text-xs">←</button>
                            </form>
                          )}
                          {i < ETAPAS.length - 1 && (
                            <form action={moverAtendimento.bind(null, a.id, 1)}>
                              <button aria-label={`Avançar para ${ETAPAS[i + 1].rotulo}`} title={`Avançar para ${ETAPAS[i + 1].rotulo}`} className="botao-secundario px-2 py-0.5 text-xs">→</button>
                            </form>
                          )}
                          {etapa.id === "FECHADO" && !a.cliente && (
                            <Link href={`/atendimentos/${a.id}#converter`} className="botao ml-auto px-2 py-0.5 text-xs">Converter em cliente</Link>
                          )}
                        </div>
                      )}
                    </li>
                  ))}
                </ul>
              </section>
            );
          })}
        </div>
      </div>

      {perdidos.length > 0 && (
        <details className="cartao">
          <summary className="cursor-pointer text-sm font-medium">{NOME_ETAPA.PERDIDO} ({perdidos.length})</summary>
          <ul className="mt-2 space-y-1 text-sm">
            {perdidos.map((a) => (
              <li key={a.id}>
                <Link href={`/atendimentos/${a.id}`} className="link">{a.nomeContato}</Link> · {a.assunto}
                {a.motivoPerda && <span className="text-slate-500"> · {a.motivoPerda}</span>}
              </li>
            ))}
          </ul>
        </details>
      )}

      {podeEditar && (
        <section className="cartao max-w-4xl">
          <h2 className="mb-3 font-semibold">Novo atendimento</h2>
          <Formulario acao={criarAtendimento} limparAoSalvar>
            <CamposAtendimento usuarios={usuarios} clientes={clientes} usuarioPadrao={usuario.id} />
            <BotaoEnviar>Registrar atendimento</BotaoEnviar>
          </Formulario>
        </section>
      )}
    </div>
  );
}
