import { db } from "@/lib/db";

/** Listas dos seletores do formulário de leilão. */
export async function opcoesLeilao() {
  const [usuarios, clientes, processos] = await Promise.all([
    db.usuario.findMany({ where: { ativo: true, perfil: { in: ["SOCIO", "ADVOGADO"] } }, orderBy: { nome: "asc" }, select: { id: true, nome: true } }),
    db.cliente.findMany({ where: { ehCliente: true }, orderBy: { nome: "asc" }, select: { id: true, nome: true }, take: 1000 }),
    db.processo.findMany({
      where: { status: "ATIVO" },
      orderBy: { atualizadoEm: "desc" },
      select: { id: true, titulo: true, numeroCnj: true },
      take: 500,
    }),
  ]);
  return {
    usuarios,
    clientes,
    processos: processos.map((p) => ({ id: p.id, nome: p.numeroCnj ? `${p.numeroCnj} · ${p.titulo}` : p.titulo })),
  };
}
