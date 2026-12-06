"use server";

import { revalidatePath } from "next/cache";
import { db } from "@/lib/db";
import { exigir } from "@/lib/auth";
import { registrar } from "@/lib/auditoria";
import { VERSAO_TERMO, normalizarModulos } from "@/lib/modulos";
import type { EstadoForm } from "@/components/Formulario";

/** Módulos contratados pelo escritório e aceite do termo de responsabilidade (só o sócio). */
export async function salvarConfiguracao(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const socio = await exigir("usuarios:gerenciar");
  if (dados.get("termo") !== "1") return { erro: "Para salvar, leia e aceite o termo de responsabilidade." };
  const modulos = normalizarModulos(dados.getAll("modulos").map(String));
  const dadosConfig = { modulos, termoAceitoEm: new Date(), termoAceitoPorId: socio.id };
  await db.configuracaoEscritorio.upsert({ where: { id: "escritorio" }, create: { id: "escritorio", ...dadosConfig }, update: dadosConfig });
  await registrar(socio.id, "configurar_modulos", "ConfiguracaoEscritorio", "escritorio", { modulos, termo: VERSAO_TERMO });
  revalidatePath("/", "layout");
  return { ok: "Configuração do escritório salva." };
}
