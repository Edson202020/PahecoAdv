import { db } from "@/lib/db";
import { AREAS, STATUS_PROCESSO } from "@/lib/rotulos";
import { STATUS_CONSULTIVO } from "@/lib/consultivo";
import { formatarData, formatarQuando, formatarMoeda } from "@/lib/formatos";
import { TODOS_AGENTES, agentePorId, promptAgente, promptCoordenador, type Padroes } from "@/lib/agentes";
import { CONEXAO_SERVIDOR, conexaoServidor, mensagemErroIA, perguntarIA, temApi, type Conexao } from "@/lib/ia";
import { decifrar } from "@/lib/cripto";

// Monta o contexto da pasta e executa a consulta aos agentes (individual ou reunião do núcleo).
// LGPD: enviamos só o necessário para a análise (nomes e polos, sem CPF, RG, endereço ou contato).

const linha = (rotulo: string, v: unknown) => (v === null || v === undefined || v === "" ? "" : `${rotulo}: ${v}\n`);

export async function contextoProcesso(id: string): Promise<string> {
  const p = await db.processo.findUnique({
    where: { id },
    include: {
      clientes: { include: { cliente: { select: { nome: true, tipo: true } } } },
      andamentos: { orderBy: { data: "desc" }, take: 15 },
      compromissos: { where: { status: "PENDENTE" }, orderBy: { inicio: "asc" }, take: 10 },
      responsavel: { select: { nome: true } },
    },
  });
  if (!p) return "";
  return (
    `DADOS DO PROCESSO (cadastro do escritório)\n` +
    linha("Título", p.titulo) +
    linha("Número", p.numeroCnj ?? p.numeroAlternativo) +
    linha("Área", AREAS[p.area]) +
    linha("Situação", STATUS_PROCESSO[p.status]) +
    linha("Tipo de ação", p.tipoAcao) +
    linha("Tribunal", p.tribunal) +
    linha("Vara", p.vara) +
    linha("Comarca", p.comarca) +
    linha("Instância", p.instancia) +
    linha("Parte contrária", p.parteContraria) +
    linha("Valor da causa", p.valorCausa ? formatarMoeda(p.valorCausa) : null) +
    linha("Distribuição", formatarData(p.dataDistribuicao)) +
    linha("Responsável", p.responsavel.nome) +
    `Partes do escritório: ${p.clientes.map((c) => `${c.cliente.nome}${c.polo ? ` (${c.polo})` : ""}${c.ehCliente ? "" : " [não cliente]"}`).join("; ") || "não cadastradas"}\n` +
    linha("Observações", p.observacoes) +
    `\nÚLTIMOS ANDAMENTOS\n${p.andamentos.map((a) => `- ${formatarData(a.data)}: ${a.descricao}`).join("\n") || "- nenhum cadastrado"}\n` +
    `\nPRAZOS E COMPROMISSOS PENDENTES\n${p.compromissos.map((c) => `- ${formatarQuando(c)}: ${c.titulo}`).join("\n") || "- nenhum"}\n`
  );
}

export async function contextoConsultivo(id: string): Promise<string> {
  const c = await db.consultivo.findUnique({
    where: { id },
    include: {
      cliente: { select: { nome: true, tipo: true } },
      responsavel: { select: { nome: true } },
      etapas: { orderBy: { ordem: "asc" } },
      compromissos: { where: { status: "PENDENTE" }, orderBy: { inicio: "asc" }, take: 10 },
    },
  });
  if (!c) return "";
  return (
    `DADOS DO CASO CONSULTIVO (cadastro do escritório)\n` +
    linha("Título", c.titulo) +
    linha("Tipo de serviço", c.tipoServico) +
    linha("Área", AREAS[c.area]) +
    linha("Situação", STATUS_CONSULTIVO[c.status]) +
    linha("Cliente", `${c.cliente.nome} (${c.cliente.tipo === "JURIDICA" ? "pessoa jurídica" : "pessoa física"})`) +
    linha("Responsável", c.responsavel.nome) +
    linha("Entrega prevista", formatarData(c.prazoEntrega)) +
    linha("Escopo e descrição", c.descricao) +
    `\nPROCEDIMENTO INTERNO\n${c.etapas.map((e) => `- [${e.feita ? "feito" : "pendente"}] ${e.descricao}`).join("\n") || "- sem etapas"}\n` +
    `\nAGENDA PENDENTE\n${c.compromissos.map((x) => `- ${formatarQuando(x)}: ${x.titulo}`).join("\n") || "- nenhum"}\n`
  );
}

/** Conexões de IA que o usuário pode usar: as dele, as do escritório e a do servidor. A pessoal padrão vem primeiro. */
export async function conexoesDisponiveis(usuarioId: string): Promise<(Conexao & { pessoal: boolean; padrao: boolean })[]> {
  const lista = await db.conexaoIA.findMany({
    where: { ativo: true, provedor: { not: "NOTEBOOKLM" }, OR: [{ usuarioId }, { usuarioId: null }] },
    select: { id: true, nome: true, provedor: true, modelo: true, urlBase: true, usuarioId: true, padrao: true },
    orderBy: [{ padrao: "desc" }, { nome: "asc" }],
  });
  const conv = lista.map((c) => ({ id: c.id, nome: c.nome, provedor: c.provedor, modelo: c.modelo, urlBase: c.urlBase, pessoal: c.usuarioId !== null, padrao: c.padrao }));
  const peso = (c: { pessoal: boolean; padrao: boolean }) => (c.pessoal && c.padrao ? 0 : !c.pessoal && c.padrao ? 1 : c.pessoal ? 2 : 3);
  conv.sort((a, b) => peso(a) - peso(b));
  const srv = conexaoServidor();
  return srv ? [...conv, { ...srv, pessoal: false, padrao: conv.length === 0 }] : conv;
}

/** Carrega as conexões escolhidas, já com a chave decifrada, conferindo que o usuário pode usá-las. */
export async function carregarConexoes(ids: string[], usuarioId: string): Promise<Conexao[]> {
  const out: Conexao[] = [];
  for (const id of [...new Set(ids)]) {
    if (id === CONEXAO_SERVIDOR) {
      const srv = conexaoServidor();
      if (srv) out.push(srv);
      continue;
    }
    const c = await db.conexaoIA.findFirst({ where: { id, ativo: true, OR: [{ usuarioId }, { usuarioId: null }] } });
    if (c?.chaveCifrada && temApi(c.provedor)) {
      out.push({ id: c.id, nome: c.nome, provedor: c.provedor, modelo: c.modelo, urlBase: c.urlBase, chave: decifrar(c.chaveCifrada) });
    }
  }
  return out;
}

/** Padrões de redação aplicáveis: os gerais ("*") e os do agente, do escritório e do advogado. */
export async function padroesDe(usuarioId: string, agente: string | null): Promise<Padroes> {
  const lista = await db.padraoAgente.findMany({
    where: { agente: { in: agente ? [TODOS_AGENTES, agente] : [TODOS_AGENTES] }, OR: [{ usuarioId: null }, { usuarioId }] },
  });
  const ordem = (a: string) => (a === TODOS_AGENTES ? 0 : 1);
  lista.sort((a, b) => ordem(a.agente) - ordem(b.agente));
  return {
    escritorio: lista.filter((p) => p.usuarioId === null).map((p) => p.instrucoes),
    pessoal: lista.filter((p) => p.usuarioId !== null).map((p) => p.instrucoes),
  };
}

export type Parecer = { agente: string; sistema?: string; texto: string; erro?: string };

const montarMensagem = (pergunta: string, contexto: string) =>
  `${contexto ? `<dados_da_pasta>\n${contexto}</dados_da_pasta>\n\n` : ""}<pedido_do_advogado>\n${pergunta}\n</pedido_do_advogado>`;

/**
 * Executa a consulta em cada sistema de IA escolhido. Na reunião, os especialistas respondem em paralelo
 * e o coordenador (no primeiro sistema que respondeu) consolida. Com vários sistemas, dá para comparar.
 */
export async function executarConsulta(opts: {
  agentes: string[];
  conexoes: Conexao[];
  usuarioId: string;
  tarefa: string;
  pergunta: string;
  contexto: string;
  reuniao: boolean;
}) {
  const mensagem = montarMensagem(opts.pergunta, opts.contexto);
  const nucleo = opts.reuniao ? opts.agentes : undefined;
  const varios = opts.conexoes.length > 1;
  const modelos = new Set<string>();
  const padroes = new Map(await Promise.all(opts.agentes.map(async (id) => [id, await padroesDe(opts.usuarioId, id)] as const)));

  const pareceres: Parecer[] = await Promise.all(
    opts.conexoes.flatMap((con) =>
      opts.agentes.map(async (id): Promise<Parecer> => {
        const a = agentePorId(id)!;
        const sistema = varios ? con.nome : undefined;
        try {
          const r = await perguntarIA(con, promptAgente(a, opts.tarefa, nucleo, padroes.get(id)), mensagem);
          if (r.modelo) modelos.add(r.modelo);
          return { agente: id, sistema, texto: r.texto, ...(r.recusado ? { erro: "recusado" } : {}) };
        } catch (e) {
          console.error("agente", id, con.provedor, e instanceof Error ? e.message : e);
          return { agente: id, sistema, texto: "", erro: mensagemErroIA(e) };
        }
      }),
    ),
  );

  let sintese: string | null = null;
  let erro: string | null = null;
  const validos = pareceres.filter((p) => p.texto && !p.erro);
  if (opts.reuniao && validos.length > 1) {
    const rotulo = (p: Parecer) => `${agentePorId(p.agente)!.nome}${p.sistema ? ` (${p.sistema})` : ""}`;
    const nomes = [...new Set(validos.map((p) => agentePorId(p.agente)!.nome))];
    const relatorios = validos.map((p) => `<parecer especialista="${rotulo(p)}">\n${p.texto}\n</parecer>`).join("\n\n");
    const coord = opts.conexoes.find((c) => validos.some((p) => !p.sistema || p.sistema === c.nome)) ?? opts.conexoes[0];
    try {
      const r = await perguntarIA(coord, promptCoordenador(opts.tarefa, nomes, await padroesDe(opts.usuarioId, null)), `${mensagem}\n\n${relatorios}`);
      sintese = r.texto;
      if (r.modelo) modelos.add(r.modelo);
    } catch (e) {
      erro = `Síntese não gerada: ${mensagemErroIA(e)}`;
    }
  }
  if (!validos.length) erro = pareceres.find((p) => p.erro)?.erro ?? "Nenhum agente respondeu.";
  return { pareceres, sintese, modelo: [...modelos].join(", ") || null, erro };
}
