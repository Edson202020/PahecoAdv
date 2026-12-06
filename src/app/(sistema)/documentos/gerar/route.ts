import { NextResponse } from "next/server";
import { db } from "@/lib/db";
import { usuarioAtual } from "@/lib/auth";
import { gerarDocx } from "@/lib/documentos";
import { camposPara } from "@/lib/campos-documento";
import { registrar } from "@/lib/auditoria";
import { identidadeDoUsuario } from "@/lib/identidade-servidor";
import { EXEMPLO_CAMPOS, lerCamposLivres } from "@/lib/modelos";

// RFC 5987: parênteses, apóstrofo e asterisco também precisam ser codificados no filename*
const codificar = (s: string) => encodeURIComponent(s).replace(/['()*]/g, (c) => `%${c.charCodeAt(0).toString(16).toUpperCase()}`);

const texto = (v: FormDataEntryValue | string | null) => (typeof v === "string" && v.trim() ? v.trim() : undefined);

async function gerar(dados: { get(nome: string): FormDataEntryValue | string | null }, livres: (conteudo: string) => Record<string, string>) {
  const usuario = await usuarioAtual();
  const modelo = await db.modeloDocumento.findUnique({ where: { id: texto(dados.get("modelo")) ?? "" } });
  if (!modelo) return NextResponse.json({ erro: "Modelo não encontrado" }, { status: 404 });
  const exemplo = dados.get("exemplo") === "1";
  let campos: Record<string, string | null | undefined>;
  let nomeArquivo: string;
  if (exemplo) {
    campos = EXEMPLO_CAMPOS;
    nomeArquivo = "exemplo de preenchimento";
  } else {
    const r = await camposPara({
      clienteId: texto(dados.get("cliente")),
      processoId: texto(dados.get("processo")),
      consultivoId: texto(dados.get("consultivo")),
      usuarioId: usuario.id,
    });
    // O que o usuário digitou completa os campos livres, sem substituir os dados do cadastro
    campos = { ...livres(modelo.conteudo), ...Object.fromEntries(Object.entries(r.campos).filter(([, v]) => v)) };
    nomeArquivo = r.nomeArquivo;
  }
  const identidade = await identidadeDoUsuario(usuario.id);
  const arquivo = await gerarDocx(modelo.conteudo, campos, { cabecalho: identidade.timbradoCabecalho, rodape: identidade.timbradoRodape });
  await registrar(usuario.id, exemplo ? "gerar_exemplo" : "gerar_documento", "ModeloDocumento", modelo.id, {
    cliente: texto(dados.get("cliente")) ?? null,
    processo: texto(dados.get("processo")) ?? null,
    consultivo: texto(dados.get("consultivo")) ?? null,
  });
  const nome = `${modelo.nome} - ${nomeArquivo}`.replace(/[\\/:*?"<>|]/g, "").slice(0, 150);
  return new NextResponse(new Uint8Array(arquivo), {
    headers: {
      "Content-Type": "application/vnd.openxmlformats-officedocument.wordprocessingml.document",
      "Content-Disposition": `attachment; filename="${nome.normalize("NFD").replace(/[^\x20-\x7e]/g, "")}.docx"; filename*=UTF-8''${codificar(nome)}.docx`,
    },
  });
}

/** Exemplo de preenchimento (dados fictícios) ou geração sem campos livres. */
export async function GET(request: Request) {
  return gerar(new URL(request.url).searchParams, () => ({}));
}

/** Geração com os campos livres preenchidos no formulário (valores, representante etc.). */
export async function POST(request: Request) {
  const dados = await request.formData();
  return gerar(dados, (conteudo) => lerCamposLivres(dados, conteudo));
}
