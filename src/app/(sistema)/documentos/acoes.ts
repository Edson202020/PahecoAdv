"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { exigir } from "@/lib/auth";
import { registrar } from "@/lib/auditoria";
import { dadosModelosPadrao } from "@/lib/modelos-padrao";
import { LIMITE_ARQUIVO, arquivoParaTexto, baixarDaNuvem, linkDeDownload, nomeDoArquivo } from "@/lib/importar-modelo";
import type { EstadoForm } from "@/components/Formulario";

export async function salvarModelo(id: string | null, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await exigir("processos:editar_proprios");
  const nome = String(dados.get("nome") ?? "").trim();
  const conteudo = String(dados.get("conteudo") ?? "");
  const categoria = String(dados.get("categoria") ?? "").trim() || null;
  const descricao = String(dados.get("descricao") ?? "").trim() || null;
  if (!nome || !conteudo.trim()) return { erro: "Informe o nome e o texto do modelo." };
  if (conteudo.length > 200_000) return { erro: "Texto longo demais para um modelo." };
  try {
    const m = id
      ? await db.modeloDocumento.update({ where: { id }, data: { nome, conteudo, categoria, descricao } })
      : await db.modeloDocumento.create({ data: { nome, conteudo, categoria, descricao } });
    await registrar(usuario.id, id ? "editar" : "criar", "ModeloDocumento", m.id);
  } catch (e) {
    if (e instanceof Prisma.PrismaClientKnownRequestError && e.code === "P2002") return { erro: "Já existe um modelo com esse nome." };
    throw e;
  }
  redirect("/documentos");
}

export async function excluirModelo(id: string) {
  const usuario = await exigir("processos:editar_proprios");
  await db.modeloDocumento.delete({ where: { id } });
  await registrar(usuario.id, "excluir", "ModeloDocumento", id);
  redirect("/documentos");
}

/** Instala os modelos padrão que ainda não existem (pelo nome); os já cadastrados ou editados ficam como estão. */
export async function instalarModelosPadrao() {
  const usuario = await exigir("processos:editar_proprios");
  const r = await db.modeloDocumento.createMany({ data: dadosModelosPadrao(), skipDuplicates: true });
  await registrar(usuario.id, "instalar_modelos_padrao", "ModeloDocumento", undefined, { incluidos: r.count });
  revalidatePath("/documentos");
  redirect("/documentos");
}

export type EstadoImportacao = { erro?: string; texto?: string; nome?: string; origem?: string };

/** Lê um documento do computador (pasta local ou sincronizada) ou de um link da nuvem e devolve o texto do modelo. */
export async function importarModelo(_: EstadoImportacao, dados: FormData): Promise<EstadoImportacao> {
  const usuario = await exigir("processos:editar_proprios");
  const arquivo = dados.get("arquivo");
  const link = String(dados.get("link") ?? "").trim();
  try {
    if (arquivo instanceof File && arquivo.size > 0) {
      if (arquivo.size > LIMITE_ARQUIVO) return { erro: "Arquivo acima de 5 MB." };
      const texto = await arquivoParaTexto(new Uint8Array(await arquivo.arrayBuffer()), arquivo.name);
      await registrar(usuario.id, "importar_modelo", "ModeloDocumento", undefined, { origem: "arquivo", nome: arquivo.name });
      return { texto, nome: nomeDoArquivo(arquivo.name), origem: `arquivo ${arquivo.name}` };
    }
    if (link) {
      const d = linkDeDownload(link);
      if ("erro" in d) return { erro: d.erro };
      const { bytes, nome } = await baixarDaNuvem(d.url);
      const texto = await arquivoParaTexto(bytes, nome);
      await registrar(usuario.id, "importar_modelo", "ModeloDocumento", undefined, { origem: d.servico });
      return { texto, nome: nome ? nomeDoArquivo(nome) : undefined, origem: d.servico };
    }
    return { erro: "Escolha um arquivo ou cole um link." };
  } catch (e) {
    const msg = e instanceof Error ? e.message : "";
    if (/timeout|aborted/i.test(msg)) return { erro: "O serviço de nuvem demorou demais para responder. Tente de novo ou baixe o arquivo e envie pelo computador." };
    if (/fetch failed|ENOTFOUND|ECONN/i.test(msg)) return { erro: "Não foi possível acessar o serviço de nuvem a partir do servidor. Baixe o arquivo e envie pelo computador." };
    return { erro: msg || "Não foi possível ler o documento." };
  }
}
