"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { StatusCertidao, TipoPessoa } from "@prisma/client";
import { db } from "@/lib/db";
import { exigir } from "@/lib/auth";
import { registrar } from "@/lib/auditoria";
import { dadosFaltantes, listarFaltantes, orgaoPorCodigo } from "@/lib/certidoes";
import { lerData, somenteDigitos, validarCnpj, validarCpf } from "@/lib/formatos";
import type { EstadoForm } from "@/components/Formulario";

const vazioParaNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const texto = z.preprocess(vazioParaNull, z.string().trim().nullable());

const esquema = z.object({
  tipo: z.nativeEnum(TipoPessoa),
  nome: z.string().trim().min(2, "Informe o nome ou a razão social."),
  cpfCnpj: z.string().trim().min(1, "Informe o CPF ou CNPJ."),
  rg: texto,
  nascimento: texto,
  mae: texto,
  pai: texto,
  endereco: texto,
  finalidade: texto,
  clienteId: texto,
});

export async function criarPedido(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await exigir("certidoes:solicitar");
  const r = esquema.safeParse(Object.fromEntries(dados));
  if (!r.success) return { erro: r.error.issues[0].message };
  const p = r.data;
  const valido = p.tipo === "FISICA" ? validarCpf(p.cpfCnpj) : validarCnpj(p.cpfCnpj);
  if (!valido) return { erro: p.tipo === "FISICA" ? "CPF inválido. Confira os dígitos." : "CNPJ inválido. Confira os dígitos." };

  const orgaos = dados.getAll("orgaos").map(String).map(orgaoPorCodigo).filter((o) => !!o);
  if (!orgaos.length) return { erro: "Escolha ao menos um órgão para pesquisar." };
  const base = { ...p, tipo: p.tipo } as const;
  for (const o of orgaos) {
    if (o.somentePJ && p.tipo === "FISICA") return { erro: `${o.nome} só se aplica a empresas.` };
    const falta = dadosFaltantes(o, base);
    if (falta.length) return { erro: `${o.nome}: falta ${listarFaltantes(falta)}.` };
  }

  const pedido = await db.pedidoCertidao.create({
    data: {
      tipo: p.tipo,
      nome: p.nome,
      cpfCnpj: somenteDigitos(p.cpfCnpj),
      finalidade: p.finalidade,
      clienteId: p.clienteId,
      solicitanteId: usuario.id,
      dados: { rg: p.rg, nascimento: p.nascimento, mae: p.mae, pai: p.pai, endereco: p.endereco },
      itens: { create: orgaos.map((o) => ({ orgao: o.codigo, nome: o.nome })) },
    },
  });

  // Completa a ficha do cliente com o que ainda estava em branco, sem sobrescrever nada.
  if (p.clienteId && dados.get("atualizarCliente") === "on") {
    const c = await db.cliente.findUnique({ where: { id: p.clienteId } });
    if (c) {
      // O CPF/CNPJ é único: só preenche se nenhum outro cadastro já usa o mesmo número.
      const doc = somenteDigitos(p.cpfCnpj);
      const docLivre = !c.cpfCnpj && !(await db.cliente.findUnique({ where: { cpfCnpj: doc }, select: { id: true } }));
      await db.cliente.update({
        where: { id: c.id },
        data: {
          rg: c.rg ?? p.rg,
          nomeMae: c.nomeMae ?? p.mae,
          nomePai: c.nomePai ?? p.pai,
          endereco: c.endereco ?? p.endereco,
          dataNascimento: c.dataNascimento ?? lerData(p.nascimento),
          ...(docLivre && { cpfCnpj: doc }),
        },
      });
      await registrar(usuario.id, "editar", "Cliente", c.id, { origem: "pedido de certidões" });
    }
  }
  await registrar(usuario.id, "criar", "PedidoCertidao", pedido.id);
  redirect(`/certidoes/${pedido.id}`);
}

export async function atualizarItem(id: string, dados: FormData) {
  const usuario = await exigir("certidoes:solicitar");
  const status = z.nativeEnum(StatusCertidao).parse(dados.get("status"));
  const item = await db.itemCertidao.update({
    where: { id },
    data: {
      status,
      protocolo: String(dados.get("protocolo") ?? "").trim() || null,
      observacao: String(dados.get("observacao") ?? "").trim() || null,
      validade: lerData(dados.get("validade")),
    },
  });
  await registrar(usuario.id, "editar", "ItemCertidao", id, { status });
  revalidatePath(`/certidoes/${item.pedidoId}`);
}

export async function excluirPedido(id: string) {
  const usuario = await exigir("certidoes:solicitar");
  await db.pedidoCertidao.delete({ where: { id } });
  await registrar(usuario.id, "excluir", "PedidoCertidao", id);
  revalidatePath("/certidoes");
  redirect("/certidoes");
}
