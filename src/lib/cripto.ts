import { createCipheriv, createDecipheriv, createHash, randomBytes } from "node:crypto";

// Cifra as chaves de API guardadas no banco (AES-256-GCM).
// A chave mestra vem de CHAVE_CRIPTOGRAFIA (ou, na falta dela, de NEXTAUTH_SECRET).
// Se a chave mestra mudar, as chaves de API precisam ser cadastradas de novo.

function chaveMestra(): Buffer {
  const segredo = process.env.CHAVE_CRIPTOGRAFIA?.trim() || process.env.NEXTAUTH_SECRET?.trim();
  if (!segredo) throw new Error("Defina CHAVE_CRIPTOGRAFIA ou NEXTAUTH_SECRET para guardar chaves de API.");
  return createHash("sha256").update(segredo).digest();
}

export function cifrar(texto: string): string {
  const iv = randomBytes(12);
  const c = createCipheriv("aes-256-gcm", chaveMestra(), iv);
  const dados = Buffer.concat([c.update(texto, "utf8"), c.final()]);
  return ["v1", iv.toString("base64"), c.getAuthTag().toString("base64"), dados.toString("base64")].join(":");
}

export function decifrar(cifrado: string): string {
  const [versao, iv, tag, dados] = cifrado.split(":");
  if (versao !== "v1" || !iv || !tag || !dados) throw new Error("Formato de chave cifrada inválido.");
  const d = createDecipheriv("aes-256-gcm", chaveMestra(), Buffer.from(iv, "base64"));
  d.setAuthTag(Buffer.from(tag, "base64"));
  return Buffer.concat([d.update(Buffer.from(dados, "base64")), d.final()]).toString("utf8");
}

/** Só o final da chave, para o usuário reconhecer qual cadastrou. */
export const finalDaChave = (chave: string) => chave.trim().slice(-4);
