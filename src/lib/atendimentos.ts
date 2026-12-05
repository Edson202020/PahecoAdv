import type { EtapaAtendimento } from "@prisma/client";

export const ETAPAS: { id: EtapaAtendimento; rotulo: string }[] = [
  { id: "NOVO", rotulo: "Novo contato" },
  { id: "TRIAGEM", rotulo: "Triagem e qualificação" },
  { id: "REUNIAO", rotulo: "Reunião agendada" },
  { id: "PROPOSTA", rotulo: "Proposta enviada" },
  { id: "FECHADO", rotulo: "Contrato fechado" },
];

export const NOME_ETAPA: Record<EtapaAtendimento, string> = {
  NOVO: "Novo contato",
  TRIAGEM: "Triagem e qualificação",
  REUNIAO: "Reunião agendada",
  PROPOSTA: "Proposta enviada",
  FECHADO: "Contrato fechado",
  PERDIDO: "Não fechou",
};

export const ORIGENS = ["WhatsApp", "Telefone", "Indicação", "Site", "Redes sociais", "Presencial", "Outra"];

/** Etapa vizinha no funil (o funil não passa de FECHADO nem volta de NOVO). */
export function etapaVizinha(atual: EtapaAtendimento, passo: 1 | -1): EtapaAtendimento | null {
  const i = ETAPAS.findIndex((e) => e.id === atual);
  if (i < 0) return passo === -1 ? "PROPOSTA" : null; // reabrir um atendimento perdido
  return ETAPAS[i + passo]?.id ?? null;
}
