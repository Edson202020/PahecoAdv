import { db } from "./db";
import { exigeDuploComando, type AlvoDuploComando } from "./duplo-comando";

export async function duploComandoAtivo(alvo: AlvoDuploComando) {
  const config = await db.configuracaoEscritorio.findUnique({ where: { id: "escritorio" }, select: { duploComando: true } });
  return exigeDuploComando(config, alvo);
}

export type Impactos = { apagados: string[]; desvinculados: string[]; bloqueio?: string };

const item = (n: number, singular: string, plural: string) => (n ? [`${n} ${n === 1 ? singular : plural}`] : []);

/** O que acontece com os registros ligados ao processo se ele for excluído. */
export async function impactosProcesso(id: string): Promise<Impactos> {
  const c = await db.processo.findUniqueOrThrow({
    where: { id },
    select: {
      _count: {
        select: {
          clientes: true, andamentos: true, consultasIA: true, apontamentos: true, compromissos: true, publicacoes: { where: { excluidaEm: null } },
          lancamentos: true, honorarios: true, documentos: true, leiloes: true, mensagensWhatsapp: true, calculos: true,
        },
      },
    },
  });
  const n = c._count;
  return {
    apagados: [
      ...item(n.andamentos, "andamento", "andamentos"),
      ...item(n.clientes, "vínculo com cliente", "vínculos com clientes"),
      ...item(n.consultasIA, "consulta aos agentes de IA", "consultas aos agentes de IA"),
    ],
    desvinculados: [
      ...item(n.compromissos, "compromisso ou prazo da agenda", "compromissos e prazos da agenda"),
      ...item(n.publicacoes, "publicação", "publicações"),
      ...item(n.lancamentos, "lançamento financeiro", "lançamentos financeiros"),
      ...item(n.honorarios, "contrato de honorários", "contratos de honorários"),
      ...item(n.calculos, "cálculo de honorários", "cálculos de honorários"),
      ...item(n.documentos, "documento", "documentos"),
      ...item(n.leiloes, "leilão", "leilões"),
      ...item(n.mensagensWhatsapp, "mensagem da secretária IA", "mensagens da secretária IA"),
    ],
    bloqueio: n.apontamentos
      ? `Há ${n.apontamentos} apontamento(s) de horas neste processo. Para não perder o histórico de horas trabalhadas, a exclusão fica bloqueada; encerre o processo (situação "Encerrado") em vez de excluí-lo.`
      : undefined,
  };
}

/** O que acontece com os registros ligados ao caso do consultivo se ele for excluído. */
export async function impactosConsultivo(id: string): Promise<Impactos> {
  const c = await db.consultivo.findUniqueOrThrow({
    where: { id },
    select: { _count: { select: { etapas: true, consultasIA: true, apontamentos: true, compromissos: true, lancamentos: true, calculos: true } } },
  });
  const n = c._count;
  return {
    apagados: [
      ...item(n.etapas, "etapa", "etapas"),
      ...item(n.consultasIA, "consulta aos agentes de IA", "consultas aos agentes de IA"),
    ],
    desvinculados: [
      ...item(n.compromissos, "compromisso da agenda", "compromissos da agenda"),
      ...item(n.lancamentos, "lançamento financeiro", "lançamentos financeiros"),
      ...item(n.calculos, "cálculo de honorários", "cálculos de honorários"),
    ],
    bloqueio: n.apontamentos
      ? `Há ${n.apontamentos} apontamento(s) de horas neste caso. Para não perder o histórico de horas trabalhadas, a exclusão fica bloqueada; conclua ou cancele o caso em vez de excluí-lo.`
      : undefined,
  };
}
