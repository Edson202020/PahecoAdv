"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { EtapaAtendimento, Prisma, TipoPessoa } from "@prisma/client";
import { db } from "@/lib/db";
import { exigir } from "@/lib/auth";
import { registrar } from "@/lib/auditoria";
import { etapaVizinha } from "@/lib/atendimentos";
import { lerDataHora, somenteDigitos, validarCnpj, validarCpf } from "@/lib/formatos";
import type { EstadoForm } from "@/components/Formulario";

const vazioParaNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const opcional = z.preprocess(vazioParaNull, z.string().trim().nullable());

const esquema = z.object({
  nomeContato: z.string().trim().min(2, "Informe o nome de quem procurou o escritório."),
  telefone: opcional,
  email: z.preprocess(vazioParaNull, z.string().trim().email("E-mail inválido.").nullable()),
  origem: opcional,
  assunto: z.string().trim().min(3, "Informe o assunto."),
  relato: opcional,
  usuarioId: z.string().min(1, "Escolha o responsável."),
  clienteId: opcional,
});

function ler(dados: FormData) {
  const r = esquema.safeParse(Object.fromEntries(dados));
  if (!r.success) return { erro: r.error.issues[0].message } as const;
  return { dados: { ...r.data, data: lerDataHora(dados.get("data")) ?? new Date() } } as const;
}

export async function criarAtendimento(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await exigir("atendimentos:editar");
  const lido = ler(dados);
  if ("erro" in lido) return { erro: lido.erro };
  const { id } = await db.atendimento.create({ data: lido.dados });
  await registrar(usuario.id, "criar", "Atendimento", id);
  revalidatePath("/atendimentos");
  return {};
}

export async function editarAtendimento(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await exigir("atendimentos:editar");
  const lido = ler(dados);
  if ("erro" in lido) return { erro: lido.erro };
  await db.atendimento.update({ where: { id }, data: lido.dados });
  await registrar(usuario.id, "editar", "Atendimento", id);
  revalidatePath(`/atendimentos/${id}`);
  redirect(`/atendimentos/${id}`);
}

export async function moverAtendimento(id: string, passo: 1 | -1) {
  const usuario = await exigir("atendimentos:editar");
  const a = await db.atendimento.findUniqueOrThrow({ where: { id } });
  const etapa = etapaVizinha(a.etapa, passo);
  if (!etapa) return;
  await db.atendimento.update({ where: { id }, data: { etapa, motivoPerda: null } });
  await registrar(usuario.id, "mover", "Atendimento", id, { de: a.etapa, para: etapa });
  revalidatePath("/atendimentos");
  revalidatePath(`/atendimentos/${id}`);
}

export async function marcarPerdido(id: string, dados: FormData) {
  const usuario = await exigir("atendimentos:editar");
  const motivo = String(dados.get("motivoPerda") ?? "").trim() || null;
  await db.atendimento.update({ where: { id }, data: { etapa: EtapaAtendimento.PERDIDO, motivoPerda: motivo } });
  await registrar(usuario.id, "perdido", "Atendimento", id, { motivo });
  revalidatePath("/atendimentos");
  redirect("/atendimentos");
}

const esquemaConversao = z.object({
  tipo: z.nativeEnum(TipoPessoa),
  nome: z.string().trim().min(2, "Informe o nome ou a razão social."),
  cpfCnpj: z.string().trim().min(1, "Informe o CPF ou CNPJ para abrir a pasta do cliente."),
  email: z.preprocess(vazioParaNull, z.string().trim().email("E-mail inválido.").nullable()),
  telefone: opcional,
  endereco: opcional,
});

/** Cria o cliente a partir do atendimento (ou vincula ao cliente já cadastrado com o mesmo documento). */
export async function converterEmCliente(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await exigir("clientes:editar");
  const r = esquemaConversao.safeParse(Object.fromEntries(dados));
  if (!r.success) return { erro: r.error.issues[0].message };
  const c = r.data;
  const valido = c.tipo === "FISICA" ? validarCpf(c.cpfCnpj) : validarCnpj(c.cpfCnpj);
  if (!valido) return { erro: c.tipo === "FISICA" ? "CPF inválido. Confira os dígitos." : "CNPJ inválido. Confira os dígitos." };
  const cpfCnpj = somenteDigitos(c.cpfCnpj);

  let clienteId: string;
  const existente = await db.cliente.findUnique({ where: { cpfCnpj } });
  if (existente) {
    clienteId = existente.id;
    if (!existente.ehCliente) await db.cliente.update({ where: { id: clienteId }, data: { ehCliente: true } });
  } else {
    try {
      ({ id: clienteId } = await db.cliente.create({ data: { ...c, cpfCnpj } }));
    } catch (e) {
      if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { erro: "Já existe um cliente com este CPF/CNPJ." };
      throw e;
    }
    await registrar(usuario.id, "criar", "Cliente", clienteId, { origem: "atendimento", atendimentoId: id });
  }
  await db.atendimento.update({ where: { id }, data: { clienteId, etapa: EtapaAtendimento.FECHADO, motivoPerda: null } });
  await registrar(usuario.id, "converter", "Atendimento", id, { clienteId, existente: !!existente });
  revalidatePath("/atendimentos");
  redirect(`/clientes/${clienteId}`);
}

export async function excluirAtendimento(id: string) {
  const usuario = await exigir("atendimentos:editar");
  await db.atendimento.delete({ where: { id } });
  await registrar(usuario.id, "excluir", "Atendimento", id);
  revalidatePath("/atendimentos");
  redirect("/atendimentos");
}
