import { db } from "@/lib/db";
import { normalizarModulos } from "@/lib/modulos";

/**
 * Ao cadastrar um processo, o responsável (e o escritório, se já configurado) passam a ter
 * Processos e Publicações, para que as intimações desse processo cheguem a quem cuida dele.
 */
export async function incluirModuloPublicacoes(responsavelId: string) {
  const [u, cfg] = await Promise.all([
    db.usuario.findUnique({ where: { id: responsavelId }, select: { modulos: true } }),
    db.configuracaoEscritorio.findUnique({ where: { id: "escritorio" }, select: { modulos: true } }),
  ]);
  const incluidos: string[] = [];
  if (u && !u.modulos.includes("publicacoes")) {
    await db.usuario.update({ where: { id: responsavelId }, data: { modulos: normalizarModulos([...u.modulos, "processos"]) } });
    incluidos.push("usuario");
  }
  if (cfg && !cfg.modulos.includes("publicacoes")) {
    await db.configuracaoEscritorio.update({ where: { id: "escritorio" }, data: { modulos: normalizarModulos([...cfg.modulos, "processos"]) } });
    incluidos.push("escritorio");
  }
  return incluidos;
}
