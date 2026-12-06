"use server";

import { revalidatePath } from "next/cache";
import bcrypt from "bcryptjs";
import { Perfil, Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { exigir } from "@/lib/auth";
import { registrar } from "@/lib/auditoria";
import { VERSAO_TERMO, normalizarModulos } from "@/lib/modulos";
import { lerIdentidade } from "@/lib/identidade";
import type { EstadoForm } from "@/components/Formulario";

export async function criarUsuario(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const admin = await exigir("usuarios:gerenciar");
  const nome = String(dados.get("nome") ?? "").trim();
  const email = String(dados.get("email") ?? "").trim().toLowerCase();
  const senha = String(dados.get("senha") ?? "");
  const perfil = dados.get("perfil") as Perfil;
  const oab = String(dados.get("oab") ?? "").trim() || null;
  if (!nome || !email) return { erro: "Informe nome e e-mail." };
  if (senha.length < 10) return { erro: "A senha inicial deve ter ao menos 10 caracteres." };
  if (!Object.values(Perfil).includes(perfil)) return { erro: "Perfil inválido." };
  if (dados.get("termo") !== "1") return { erro: "Para cadastrar, leia e aceite o termo de responsabilidade." };
  const modulos = normalizarModulos(dados.getAll("modulos").map(String));
  const lida = lerIdentidade(dados);
  if ("erro" in lida) return { erro: lida.erro };
  try {
    const u = await db.usuario.create({
      data: {
        nome, email, perfil, oab, senhaHash: await bcrypt.hash(senha, 12), modulos, termoAceitoEm: new Date(), termoAceitoPorId: admin.id,
        ...lida.identidade,
      },
    });
    await registrar(admin.id, "criar", "Usuario", u.id, { modulos, termo: VERSAO_TERMO });
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { erro: "E-mail já cadastrado." };
    throw e;
  }
  revalidatePath("/usuarios");
  return { ok: "Usuário cadastrado." };
}

/** Altera os módulos do usuário (os principais ficam sempre). Exige novo aceite do termo. */
export async function salvarModulosUsuario(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const admin = await exigir("usuarios:gerenciar");
  if (dados.get("termo") !== "1") return { erro: "Para alterar as atribuições, leia e aceite o termo de responsabilidade." };
  const modulos = normalizarModulos(dados.getAll("modulos").map(String));
  await db.usuario.update({ where: { id }, data: { modulos, termoAceitoEm: new Date(), termoAceitoPorId: admin.id } });
  await registrar(admin.id, "alterar_modulos", "Usuario", id, { modulos, termo: VERSAO_TERMO });
  revalidatePath("/usuarios");
  return { ok: "Módulos atualizados." };
}

/** Timbrado e cores próprios do advogado; em branco, valem os do escritório. */
export async function salvarIdentidadeUsuario(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const admin = await exigir("usuarios:gerenciar");
  const lida = lerIdentidade(dados);
  if ("erro" in lida) return { erro: lida.erro };
  await db.usuario.update({ where: { id }, data: lida.identidade });
  await registrar(admin.id, "alterar_identidade_visual", "Usuario", id, {
    timbrado: { cabecalho: !!lida.identidade.timbradoCabecalho, rodape: !!lida.identidade.timbradoRodape },
    cores: { primaria: lida.identidade.corPrimaria, secundaria: lida.identidade.corSecundaria },
  });
  revalidatePath("/", "layout");
  return { ok: "Identidade visual salva." };
}

export async function alternarAtivo(id: string) {
  const admin = await exigir("usuarios:gerenciar");
  if (id === admin.id) throw new Error("Você não pode bloquear o próprio acesso.");
  const u = await db.usuario.findUniqueOrThrow({ where: { id } });
  await db.usuario.update({ where: { id }, data: { ativo: !u.ativo } });
  await registrar(admin.id, u.ativo ? "bloquear" : "desbloquear", "Usuario", id);
  revalidatePath("/usuarios");
}

export async function alterarPerfil(id: string, dados: FormData) {
  const admin = await exigir("usuarios:gerenciar");
  const perfil = dados.get("perfil") as Perfil;
  if (!Object.values(Perfil).includes(perfil)) throw new Error("Perfil inválido.");
  if (id === admin.id && perfil !== "SOCIO") throw new Error("Você não pode retirar o próprio perfil de sócio.");
  const oab = String(dados.get("oab") ?? "").trim() || null;
  await db.usuario.update({ where: { id }, data: { perfil, oab } });
  await registrar(admin.id, "alterar_perfil", "Usuario", id, { perfil, oab });
  revalidatePath("/usuarios");
}

export async function redefinirSenha(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const admin = await exigir("usuarios:gerenciar");
  const senha = String(dados.get("senha") ?? "");
  if (senha.length < 10) return { erro: "A senha deve ter ao menos 10 caracteres." };
  await db.usuario.update({ where: { id }, data: { senhaHash: await bcrypt.hash(senha, 12) } });
  await registrar(admin.id, "redefinir_senha", "Usuario", id);
  return {};
}
