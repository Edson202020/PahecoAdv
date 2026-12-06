import { db } from "@/lib/db";
import { AREAS, STATUS_PROCESSO } from "@/lib/rotulos";
import { STATUS_CONSULTIVO } from "@/lib/consultivo";
import { formatarData, formatarQuando, formatarMoeda } from "@/lib/formatos";
import { agentePorId, promptAgente, promptCoordenador } from "@/lib/agentes";
import { erroIA, perguntarClaude } from "@/lib/claude";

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

export type Parecer = { agente: string; texto: string; erro?: string };

const montarMensagem = (pergunta: string, contexto: string) =>
  `${contexto ? `<dados_da_pasta>\n${contexto}</dados_da_pasta>\n\n` : ""}<pedido_do_advogado>\n${pergunta}\n</pedido_do_advogado>`;

/** Executa a consulta. Na reunião, os especialistas respondem em paralelo e o coordenador consolida. */
export async function executarConsulta(opts: { agentes: string[]; tarefa: string; pergunta: string; contexto: string; reuniao: boolean }) {
  const mensagem = montarMensagem(opts.pergunta, opts.contexto);
  const nucleo = opts.reuniao ? opts.agentes : undefined;
  let modelo: string | null = null;

  const pareceres: Parecer[] = await Promise.all(
    opts.agentes.map(async (id): Promise<Parecer> => {
      const a = agentePorId(id)!;
      try {
        const r = await perguntarClaude(promptAgente(a, opts.tarefa, nucleo), mensagem);
        modelo ??= r.modelo;
        return { agente: id, texto: r.texto, ...(r.recusado ? { erro: "recusado" } : {}) };
      } catch (e) {
        console.error("agente", id, e instanceof Error ? e.message : e);
        return { agente: id, texto: "", erro: erroIA(e) };
      }
    }),
  );

  let sintese: string | null = null;
  let erro: string | null = null;
  const validos = pareceres.filter((p) => p.texto && !p.erro);
  if (opts.reuniao && validos.length > 1) {
    const nomes = validos.map((p) => agentePorId(p.agente)!.nome);
    const relatorios = validos.map((p) => `<parecer especialista="${agentePorId(p.agente)!.nome}">\n${p.texto}\n</parecer>`).join("\n\n");
    try {
      const r = await perguntarClaude(promptCoordenador(opts.tarefa, nomes), `${mensagem}\n\n${relatorios}`);
      sintese = r.texto;
      modelo ??= r.modelo;
    } catch (e) {
      erro = `Síntese não gerada: ${erroIA(e)}`;
    }
  }
  if (!validos.length) erro = pareceres.find((p) => p.erro)?.erro ?? "Nenhum agente respondeu.";
  return { pareceres, sintese, modelo, erro };
}
