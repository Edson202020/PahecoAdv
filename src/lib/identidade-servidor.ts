import { db } from "./db";
import { identidadeEfetiva, type Identidade } from "./identidade";

const SO_CORES = { corPrimaria: true, corSecundaria: true } as const;
const TUDO = { ...SO_CORES, timbradoCabecalho: true, timbradoRodape: true } as const;

/** Timbrado e cores valendo para o usuário (os dele prevalecem sobre os do escritório). */
export async function identidadeDoUsuario(usuarioId: string): Promise<Identidade> {
  const [escritorio, usuario] = await Promise.all([
    db.configuracaoEscritorio.findUnique({ where: { id: "escritorio" }, select: TUDO }),
    db.usuario.findUnique({ where: { id: usuarioId }, select: TUDO }),
  ]);
  return identidadeEfetiva(escritorio, usuario);
}

/** Só as cores (consulta leve, feita em toda página). */
export async function coresDoUsuario(usuarioId: string) {
  const [escritorio, usuario] = await Promise.all([
    db.configuracaoEscritorio.findUnique({ where: { id: "escritorio" }, select: SO_CORES }),
    db.usuario.findUnique({ where: { id: usuarioId }, select: SO_CORES }),
  ]);
  const { corPrimaria, corSecundaria } = identidadeEfetiva(escritorio, usuario);
  return { corPrimaria, corSecundaria };
}
