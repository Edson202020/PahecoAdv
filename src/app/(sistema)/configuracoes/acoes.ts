"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { exigir } from "@/lib/auth";
import { registrar } from "@/lib/auditoria";
import { VERSAO_TERMO, normalizarModulos } from "@/lib/modulos";
import { normalizarDuploComando } from "@/lib/duplo-comando";
import { lerIdentidade } from "@/lib/identidade";
import type { EstadoForm } from "@/components/Formulario";

/** Módulos, duplo comando, identidade visual e aceite do termo de responsabilidade (só o sócio). */
export async function salvarConfiguracao(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const socio = await exigir("usuarios:gerenciar");
  if (dados.get("termo") !== "1") return { erro: "Para salvar, leia e aceite o termo de responsabilidade." };
  const modulos = normalizarModulos(dados.getAll("modulos").map(String));
  const duploComando = normalizarDuploComando(dados.getAll("duploComando").map(String));
  const lida = lerIdentidade(dados);
  if ("erro" in lida) return { erro: lida.erro };
  const dadosConfig = { modulos, duploComando, ...lida.identidade, termoAceitoEm: new Date(), termoAceitoPorId: socio.id };
  await db.configuracaoEscritorio.upsert({ where: { id: "escritorio" }, create: { id: "escritorio", ...dadosConfig }, update: dadosConfig });
  await registrar(socio.id, "configurar_modulos", "ConfiguracaoEscritorio", "escritorio", {
    modulos,
    duploComando,
    termo: VERSAO_TERMO,
    timbrado: { cabecalho: !!lida.identidade.timbradoCabecalho, rodape: !!lida.identidade.timbradoRodape },
    cores: { primaria: lida.identidade.corPrimaria, secundaria: lida.identidade.corSecundaria },
  });
  revalidatePath("/", "layout");
  return { ok: "Configuração do escritório salva." };
}
