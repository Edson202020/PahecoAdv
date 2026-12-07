import Link from "next/link";
import { db } from "@/lib/db";
import { usuarioAtual } from "@/lib/auth";
import { pode } from "@/lib/permissoes";
import { agendaPendente } from "@/lib/agenda";
import { formatarData, formatarMoeda, hojeSP } from "@/lib/formatos";
import { ListaCompromissos } from "@/components/ListaCompromissos";
import { Icone, type NomeIcone } from "@/components/Icone";

const ABERTOS = ["ABERTO", "EM_ANDAMENTO", "AGUARDANDO_CLIENTE"] as const;

function saudacao() {
  const hora = Number(new Intl.DateTimeFormat("pt-BR", { hour: "numeric", hourCycle: "h23", timeZone: "America/Sao_Paulo" }).format(new Date()));
  return hora < 12 ? "Bom dia" : hora < 18 ? "Boa tarde" : "Boa noite";
}

function dataDeHoje() {
  const t = new Intl.DateTimeFormat("pt-BR", { weekday: "long", day: "numeric", month: "long", year: "numeric", timeZone: "America/Sao_Paulo" }).format(new Date());
  return t.charAt(0).toUpperCase() + t.slice(1);
}

type Tom = "vermelho" | "ambar" | "neutro" | "marca";
const TONS: Record<Tom, { icone: string; valor: string }> = {
  vermelho: { icone: "bg-red-100 text-red-700", valor: "text-red-700" },
  ambar: { icone: "bg-amber-100 text-amber-700", valor: "text-amber-700" },
  neutro: { icone: "bg-slate-100 text-slate-600", valor: "text-slate-900" },
  marca: { icone: "bg-marca-50 text-marca-700", valor: "text-slate-900" },
};

function Indicador({ rotulo, valor, icone, tom, href, detalhe }: { rotulo: string; valor: number; icone: NomeIcone; tom: Tom; href: string; detalhe?: string }) {
  return (
    <Link href={href} className="cartao group flex items-center gap-3 p-3 transition sm:gap-4 sm:p-4 hover:-translate-y-0.5 hover:border-marca-600 hover:shadow-md">
      <span className={`hidden h-11 w-11 shrink-0 sm:flex items-center justify-center rounded-lg ${TONS[tom].icone}`}>
        <Icone nome={icone} className="h-5 w-5" />
      </span>
      <span className="min-w-0">
        <span className={`block text-2xl font-semibold leading-tight ${TONS[tom].valor}`}>{valor}</span>
        <span className="block text-sm text-slate-600">{rotulo}</span>
        {detalhe && <span className="block text-xs text-slate-400">{detalhe}</span>}
      </span>
    </Link>
  );
}

function Secao({ titulo, icone, acao, children, className = "" }: { titulo: string; icone: NomeIcone; acao?: React.ReactNode; children: React.ReactNode; className?: string }) {
  return (
    <section className={`cartao ${className}`}>
      <div className="mb-3 flex items-center justify-between gap-2">
        <h2 className="flex items-center gap-2 font-semibold">
          <Icone nome={icone} className="h-5 w-5 text-marca-600" />
          {titulo}
        </h2>
        {acao}
      </div>
      {children}
    </section>
  );
}

export default async function Painel() {
  const usuario = await usuarioAtual();
  const tem = (m: string) => usuario.modulos.includes(m);
  const verFinanceiro = pode(usuario.perfil, "financeiro:ver");
  const hoje = new Date(`${hojeSP()}T00:00:00Z`);
  const em30 = new Date(hoje);
  em30.setUTCDate(em30.getUTCDate() + 30);
  const configurar = pode(usuario.perfil, "usuarios:gerenciar") && !(await db.configuracaoEscritorio.findUnique({ where: { id: "escritorio" }, select: { id: true } }));
  const minhasPublicacoes = { excluidaEm: null, tratada: false, OR: [{ responsavelId: usuario.id }, { responsavelId: null }] };

  const [{ atrasados, deHoje, proximos }, processosAtivos, aConfirmar, publicacoes, ultimasPublicacoes, entregas, receber, receberVencido] = await Promise.all([
    agendaPendente({ responsavelId: usuario.id, dias: 7 }),
    tem("processos") ? db.processo.count({ where: { status: "ATIVO", responsavelId: usuario.id } }) : 0,
    db.compromisso.count({ where: { status: "PENDENTE", tipo: "PRAZO", confirmado: false, responsavelId: usuario.id } }),
    tem("publicacoes") ? db.publicacao.count({ where: minhasPublicacoes }) : 0,
    tem("publicacoes")
      ? db.publicacao.findMany({
          where: minhasPublicacoes,
          orderBy: { dataDisponibilizacao: "desc" },
          take: 4,
          select: { id: true, texto: true, dataDisponibilizacao: true, origem: true, processo: { select: { id: true, titulo: true } } },
        })
      : [],
    tem("consultivo")
      ? db.consultivo.findMany({
          where: { responsavelId: usuario.id, status: { in: [...ABERTOS] } },
          orderBy: [{ prazoEntrega: { sort: "asc", nulls: "last" } }],
          take: 4,
          select: { id: true, titulo: true, prazoEntrega: true, cliente: { select: { nome: true } } },
        })
      : [],
    verFinanceiro
      ? db.lancamento.aggregate({ where: { tipo: "RECEITA", status: "ABERTO", vencimento: { gte: hoje, lt: em30 } }, _sum: { valor: true }, _count: true })
      : null,
    verFinanceiro
      ? db.lancamento.aggregate({ where: { tipo: "RECEITA", status: "ABERTO", vencimento: { lt: hoje } }, _sum: { valor: true }, _count: true })
      : null,
  ]);
  const podeConfirmar = pode(usuario.perfil, "prazos:confirmar");
  const diaHoje = hojeSP();

  const atalhos: { href: string; rotulo: string; icone: NomeIcone }[] = [
    ...(pode(usuario.perfil, "prazos:criar") ? [{ href: "/agenda/novo", rotulo: "Novo prazo ou compromisso", icone: "agenda" as const }] : []),
    ...(tem("processos") && pode(usuario.perfil, "processos:editar_proprios") ? [{ href: "/processos/novo", rotulo: "Novo processo", icone: "processos" as const }] : []),
    ...(tem("consultivo") && pode(usuario.perfil, "processos:editar_proprios") ? [{ href: "/consultivo/novo", rotulo: "Novo caso consultivo", icone: "consultivo" as const }] : []),
    ...(pode(usuario.perfil, "clientes:editar") ? [{ href: "/clientes/novo", rotulo: "Novo cliente", icone: "clientes" as const }] : []),
    ...(tem("documentos") ? [{ href: "/documentos", rotulo: "Gerar documento", icone: "documentos" as const }] : []),
  ];

  const indicadores = [
    { rotulo: "Atrasados", valor: atrasados.length, icone: "alerta" as const, tom: (atrasados.length ? "vermelho" : "neutro") as Tom, href: "/agenda" },
    { rotulo: "Para hoje", valor: deHoje.length, icone: "relogio" as const, tom: "marca" as Tom, href: "/agenda?visao=dia" },
    { rotulo: "Prazos a confirmar", valor: aConfirmar, icone: "check" as const, tom: (aConfirmar ? "ambar" : "neutro") as Tom, href: "/agenda" },
    ...(tem("publicacoes") ? [{ rotulo: "Publicações a tratar", valor: publicacoes, icone: "publicacoes" as const, tom: (publicacoes ? "ambar" : "neutro") as Tom, href: "/publicacoes" }] : []),
    ...(tem("processos") ? [{ rotulo: "Meus processos ativos", valor: processosAtivos, icone: "processos" as const, tom: "marca" as Tom, href: "/processos?meus=1" }] : []),
  ];

  return (
    <div className="mx-auto max-w-6xl space-y-6">
      {configurar && (
        <p className="flex items-start gap-2 rounded-lg border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
          <Icone nome="alerta" className="mt-0.5 h-4 w-4 shrink-0" />
          <span>
            Conclua a <Link href="/configuracoes" className="link">Configuração do escritório</Link>: escolha os módulos e aceite o termo de
            responsabilidade pelas atribuições.
          </span>
        </p>
      )}

      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <p className="text-sm text-slate-500">{dataDeHoje()}</p>
          <h1>{saudacao()}, {usuario.nome.split(" ")[0]}</h1>
        </div>
        {atalhos.length > 0 && (
          <div className="grid w-full grid-cols-2 gap-2 sm:flex sm:w-auto sm:flex-wrap" data-atalhos>
            {atalhos.map((a, i) => (
              <Link key={a.href} href={a.href} className={`${i === 0 ? "botao col-span-2" : "botao-secundario"} px-3 text-xs sm:px-4 sm:text-sm`}>
                <Icone nome={i === 0 ? "mais" : a.icone} className="h-4 w-4" />
                {a.rotulo}
              </Link>
            ))}
          </div>
        )}
      </div>

      <div className="grid grid-cols-2 gap-3 lg:grid-cols-3 xl:grid-cols-5" data-indicadores>
        {indicadores.map((n) => <Indicador key={n.rotulo} {...n} />)}
      </div>

      <div className="grid gap-6 lg:grid-cols-3">
        <div className="space-y-6 lg:col-span-2">
          {atrasados.length > 0 && (
            <Secao titulo={`Atrasados (${atrasados.length})`} icone="alerta" className="border-red-200 bg-red-50/30">
              <ListaCompromissos itens={atrasados} vazio="" podeConfirmar={podeConfirmar} destaque="atraso" />
            </Secao>
          )}
          <Secao titulo="Hoje" icone="relogio" acao={<Link href="/agenda?visao=dia" className="link text-sm">Ver o dia</Link>}>
            <ListaCompromissos itens={deHoje} vazio="Nada marcado para hoje." podeConfirmar={podeConfirmar} />
          </Secao>
          <Secao titulo="Próximos 7 dias" icone="agenda" acao={<Link href="/agenda" className="link text-sm">Agenda completa</Link>}>
            <ListaCompromissos itens={proximos} vazio="Nada nos próximos 7 dias." podeConfirmar={podeConfirmar} />
          </Secao>
        </div>

        <div className="space-y-6">
          {tem("publicacoes") && (
            <Secao titulo="Publicações a tratar" icone="publicacoes" acao={<Link href="/publicacoes" className="link text-sm">Abrir</Link>}>
              {ultimasPublicacoes.length === 0 ? (
                <p className="text-sm text-slate-500">Nenhuma publicação pendente.</p>
              ) : (
                <ul className="space-y-3 text-sm">
                  {ultimasPublicacoes.map((p) => (
                    <li key={p.id} className="border-l-2 border-marca-100 pl-3">
                      <p className="text-xs text-slate-500">
                        {formatarData(p.dataDisponibilizacao)} · {p.origem}
                        {p.processo && <> · <Link href={`/processos/${p.processo.id}`} className="link">{p.processo.titulo}</Link></>}
                      </p>
                      <p className="line-clamp-2 text-slate-700">{p.texto}</p>
                    </li>
                  ))}
                </ul>
              )}
            </Secao>
          )}

          {tem("consultivo") && (
            <Secao titulo="Minhas entregas no consultivo" icone="consultivo" acao={<Link href="/consultivo?meus=1" className="link text-sm">Abrir</Link>}>
              {entregas.length === 0 ? (
                <p className="text-sm text-slate-500">Nenhum caso em aberto sob sua responsabilidade.</p>
              ) : (
                <ul className="divide-y divide-slate-100 text-sm">
                  {entregas.map((c) => {
                    const atrasado = c.prazoEntrega && c.prazoEntrega.toISOString().slice(0, 10) < diaHoje;
                    return (
                      <li key={c.id} className="flex items-start justify-between gap-2 py-2">
                        <span className="min-w-0">
                          <Link href={`/consultivo/${c.id}`} className="link">{c.titulo}</Link>
                          <span className="block text-xs text-slate-500">{c.cliente.nome}</span>
                        </span>
                        <span className={`selo ${atrasado ? "selo-vermelho" : c.prazoEntrega ? "selo-cinza" : "selo-cinza opacity-70"}`}>
                          {c.prazoEntrega ? formatarData(c.prazoEntrega) : "sem prazo"}
                        </span>
                      </li>
                    );
                  })}
                </ul>
              )}
            </Secao>
          )}

          {receber && receberVencido && (
            <Secao titulo="A receber" icone="financeiro" acao={<Link href="/financeiro" className="link text-sm">Financeiro</Link>}>
              <dl className="grid grid-cols-2 gap-3 text-sm">
                <div className="rounded-lg bg-slate-50 p-3">
                  <dt className="text-xs text-slate-500">Próximos 30 dias</dt>
                  <dd className="text-lg font-semibold">{formatarMoeda(Number(receber._sum.valor ?? 0))}</dd>
                  <dd className="text-xs text-slate-400">{receber._count} lançamento(s)</dd>
                </div>
                <div className={`rounded-lg p-3 ${receberVencido._count ? "bg-red-50" : "bg-slate-50"}`}>
                  <dt className="text-xs text-slate-500">Vencido e não recebido</dt>
                  <dd className={`text-lg font-semibold ${receberVencido._count ? "text-red-700" : ""}`}>{formatarMoeda(Number(receberVencido._sum.valor ?? 0))}</dd>
                  <dd className="text-xs text-slate-400">{receberVencido._count} lançamento(s)</dd>
                </div>
              </dl>
            </Secao>
          )}
        </div>
      </div>
    </div>
  );
}
