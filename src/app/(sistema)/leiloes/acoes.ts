"use server";

import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import { z } from "zod";
import { Prisma, StatusLeilao } from "@prisma/client";
import { db } from "@/lib/db";
import { exigir } from "@/lib/auth";
import { registrar } from "@/lib/auditoria";
import { lerNumero } from "@/lib/leilao";
import { formatarMoeda, lerDataHora } from "@/lib/formatos";
import type { EstadoForm } from "@/components/Formulario";

const vazioParaNull = (v: unknown) => (typeof v === "string" && v.trim() === "" ? null : v);
const texto = z.preprocess(vazioParaNull, z.string().trim().nullable());

const esquema = z.object({
  titulo: z.string().trim().min(3, "Dê um nome ao leilão (ex.: apartamento na Bela Vista)."),
  status: z.nativeEnum(StatusLeilao),
  leiloeiro: texto,
  leiloeiroMatricula: texto,
  site: z.preprocess(vazioParaNull, z.string().trim().url("Site do leiloeiro inválido. Use o endereço completo com https://").nullable()),
  leiloeiroTelefone: texto,
  leiloeiroEmail: z.preprocess(vazioParaNull, z.string().trim().email("E-mail do leiloeiro inválido.").nullable()),
  loginArrematante: texto,
  tipoImovel: texto,
  matricula: texto,
  cartorio: texto,
  descricao: texto,
  endereco: texto,
  cidade: texto,
  uf: z.preprocess(vazioParaNull, z.string().trim().toUpperCase().length(2, "UF com 2 letras.").nullable()),
  cep: texto,
  ocupacao: z.preprocess(vazioParaNull, z.enum(["SIM", "NAO"]).nullable()),
  ocupante: texto,
  condicaoOcupante: texto,
  pagamento: texto,
  observacoes: texto,
  irModo: z.enum(["PF", "MANUAL", "NENHUM"]),
  processoId: texto,
  clienteId: texto,
  responsavelId: z.string().min(1),
});

const DECIMAIS = ["area", "valorAvaliacao", "minimo1", "minimo2", "lance", "vendaPrevista"] as const;
const PERCENTUAIS = ["comissaoPct", "itbiPct", "registroPct", "imissaoPct", "despesaVendaPct", "irPct", "manutencaoMensal"] as const;

function ler(dados: FormData) {
  const r = esquema.safeParse(Object.fromEntries(dados));
  if (!r.success) return { erro: r.error.issues[0].message } as const;
  const numeros: Record<string, number | null> = {};
  for (const k of DECIMAIS) numeros[k] = lerNumero(dados.get(k));
  for (const k of PERCENTUAIS) {
    const v = lerNumero(dados.get(k)) ?? 0;
    if (v < 0) return { erro: "Percentuais e valores não podem ser negativos." } as const;
    numeros[k] = v;
  }
  const meses = Math.round(lerNumero(dados.get("manutencaoMeses")) ?? 0);
  const data1 = lerDataHora(dados.get("data1"));
  const data2 = lerDataHora(dados.get("data2"));
  if (data1 && data2 && data2 < data1) return { erro: "O 2º leilão não pode ser antes do 1º." } as const;
  return {
    dados: {
      ...r.data,
      direitos: dados.get("direitos") === "on",
      ...numeros,
      manutencaoMeses: Math.max(0, meses),
      data1,
      data2,
    } as Prisma.LeilaoUncheckedCreateInput,
  } as const;
}

export async function criarLeilao(_: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await exigir("leiloes:gerenciar");
  const lido = ler(dados);
  if ("erro" in lido) return { erro: lido.erro };
  const { id } = await db.leilao.create({ data: lido.dados });
  await registrar(usuario.id, "criar", "Leilao", id);
  redirect(`/leiloes/${id}`);
}

export async function editarLeilao(id: string, _: EstadoForm, dados: FormData): Promise<EstadoForm> {
  const usuario = await exigir("leiloes:gerenciar");
  const lido = ler(dados);
  if ("erro" in lido) return { erro: lido.erro };
  await db.leilao.update({ where: { id }, data: lido.dados });
  await registrar(usuario.id, "editar", "Leilao", id);
  revalidatePath(`/leiloes/${id}`);
  revalidatePath("/leiloes");
  redirect(`/leiloes/${id}`);
}

/** Lança as datas do 1º e do 2º leilão na agenda do responsável, sem duplicar. */
export async function lancarNaAgenda(id: string) {
  const usuario = await exigir("leiloes:gerenciar");
  const l = await db.leilao.findUniqueOrThrow({ where: { id } });
  const datas = [["1º leilão", l.data1], ["2º leilão", l.data2]] as const;
  for (const [rotulo, inicio] of datas) {
    if (!inicio) continue;
    const titulo = `${rotulo}: ${l.titulo}`;
    const existe = await db.compromisso.findFirst({ where: { titulo, inicio } });
    if (existe) continue;
    await db.compromisso.create({
      data: {
        tipo: "TAREFA",
        titulo,
        descricao: [l.site && `Site do leiloeiro: ${l.site}`, l.minimo1 && rotulo.startsWith("1") && `Lance mínimo: ${formatarMoeda(l.minimo1)}`, l.minimo2 && rotulo.startsWith("2") && `Lance mínimo: ${formatarMoeda(l.minimo2)}`]
          .filter(Boolean)
          .join("\n") || null,
        inicio,
        confirmado: true,
        prioridade: "alta",
        processoId: l.processoId,
        responsavelId: l.responsavelId,
      },
    });
  }
  await registrar(usuario.id, "agendar", "Leilao", id);
  revalidatePath(`/leiloes/${id}`);
  revalidatePath("/agenda");
}

export async function excluirLeilao(id: string) {
  const usuario = await exigir("leiloes:gerenciar");
  await db.leilao.delete({ where: { id } });
  await registrar(usuario.id, "excluir", "Leilao", id);
  revalidatePath("/leiloes");
  redirect("/leiloes");
}
