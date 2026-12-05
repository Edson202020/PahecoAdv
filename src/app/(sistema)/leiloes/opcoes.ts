import { db } from "@/lib/db";

/** Responsáveis do formulário de leilão. Cliente e processo são escolhidos por busca. */
export async function opcoesLeilao() {
  const usuarios = await db.usuario.findMany({
    where: { ativo: true, perfil: { in: ["SOCIO", "ADVOGADO"] } },
    orderBy: { nome: "asc" },
    select: { id: true, nome: true },
  });
  return { usuarios };
}
