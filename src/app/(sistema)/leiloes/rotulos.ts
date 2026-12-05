import type { StatusLeilao } from "@prisma/client";

export const STATUS_LEILAO: Record<StatusLeilao, string> = {
  EM_ANALISE: "Em análise",
  HABILITADO: "Habilitado",
  ARREMATADO: "Arrematado",
  VENDIDO: "Vendido",
  DESCARTADO: "Descartado",
};

export const TIPOS_IMOVEL = ["Apartamento", "Casa", "Terreno", "Sala comercial", "Galpão", "Imóvel rural", "Outro"];
