"use client";

import { useState } from "react";
import { CONTRASTE_MINIMO, LIMITE_IMAGEM_BYTES, contraste } from "@/lib/identidade";

const LARGURA_MAXIMA = 2000; // px: imagens maiores são reduzidas antes do envio

function lerArquivo(arquivo: Blob): Promise<string> {
  return new Promise((ok, falha) => {
    const leitor = new FileReader();
    leitor.onload = () => ok(String(leitor.result));
    leitor.onerror = () => falha(leitor.error);
    leitor.readAsDataURL(arquivo);
  });
}

/** Converte para PNG ou JPEG, reduz imagens muito grandes e garante o limite de tamanho. */
async function prepararImagem(arquivo: Blob): Promise<string> {
  const original = await lerArquivo(arquivo);
  const tipoAceito = /^data:image\/(png|jpeg);/.test(original);
  if (tipoAceito && arquivo.size <= LIMITE_IMAGEM_BYTES) return original;
  const img = new Image();
  await new Promise((ok, falha) => { img.onload = ok; img.onerror = falha; img.src = original; });
  const escala = Math.min(1, LARGURA_MAXIMA / img.naturalWidth);
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(img.naturalWidth * escala);
  canvas.height = Math.round(img.naturalHeight * escala);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "#ffffff";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
  const png = canvas.toDataURL("image/png");
  if (png.length * 0.75 <= LIMITE_IMAGEM_BYTES) return png;
  for (const q of [0.9, 0.8, 0.7, 0.6]) {
    const jpg = canvas.toDataURL("image/jpeg", q);
    if (jpg.length * 0.75 <= LIMITE_IMAGEM_BYTES) return jpg;
  }
  throw new Error("A imagem continua acima de 1 MB mesmo depois de reduzida. Use uma imagem menor.");
}

function CampoImagem({ nome, rotulo, dica, inicial }: { nome: string; rotulo: string; dica: string; inicial: string | null }) {
  const [valor, setValor] = useState(inicial ?? "");
  const [erro, setErro] = useState("");

  async function usar(arquivo: Blob | null | undefined) {
    setErro("");
    if (!arquivo || !arquivo.type.startsWith("image/")) {
      setErro("Cole ou escolha uma imagem (PNG ou JPEG). Para colar, copie a imagem do timbrado e use Ctrl+V aqui.");
      return;
    }
    try {
      setValor(await prepararImagem(arquivo));
    } catch (e) {
      setErro(e instanceof Error ? e.message : "Não foi possível ler a imagem.");
    }
  }

  return (
    <div className="space-y-1" data-campo-imagem={nome}>
      <p className="rotulo">{rotulo}</p>
      <input type="hidden" name={nome} value={valor} />
      <div
        tabIndex={0}
        role="button"
        aria-label={`${rotulo}: clique aqui e cole a imagem com Ctrl+V`}
        onPaste={(e) => {
          const item = [...e.clipboardData.items].find((i) => i.type.startsWith("image/"));
          e.preventDefault();
          void usar(item?.getAsFile());
        }}
        onDragOver={(e) => e.preventDefault()}
        onDrop={(e) => { e.preventDefault(); void usar(e.dataTransfer.files[0]); }}
        className="flex min-h-24 cursor-text items-center justify-center rounded-md border-2 border-dashed border-slate-300 bg-white p-2 text-center text-sm text-slate-500 focus:border-marca-600 focus:outline-none"
      >
        {valor ? (
          // eslint-disable-next-line @next/next/no-img-element
          <img src={valor} alt={`Pré-visualização: ${rotulo}`} className="max-h-32 max-w-full object-contain" />
        ) : (
          <span>Clique aqui e cole a imagem (Ctrl+V), ou arraste o arquivo.</span>
        )}
      </div>
      <div className="flex flex-wrap items-center gap-2 text-xs">
        <label className="botao-secundario cursor-pointer px-2 py-1 text-xs">
          Escolher arquivo
          <input type="file" accept="image/png,image/jpeg,image/webp" className="sr-only" onChange={(e) => void usar(e.target.files?.[0])} />
        </label>
        {valor && (
          <button type="button" className="botao-secundario px-2 py-1 text-xs" onClick={() => setValor("")}>Remover</button>
        )}
        <span className="text-slate-500">{dica}</span>
      </div>
      {erro && <p className="text-sm text-red-700">{erro}</p>}
    </div>
  );
}

function CampoCor({ nome, rotulo, inicial, padrao }: { nome: string; rotulo: string; inicial: string | null; padrao: string }) {
  const [ativo, setAtivo] = useState(!!inicial);
  const [cor, setCor] = useState(inicial ?? padrao);
  const razao = contraste(cor, "#ffffff");
  return (
    <div className="space-y-1" data-campo-cor={nome}>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" checked={ativo} onChange={(e) => setAtivo(e.target.checked)} />
        {rotulo}
      </label>
      {ativo ? (
        <div className="flex flex-wrap items-center gap-2">
          <input type="color" name={nome} value={cor} onChange={(e) => setCor(e.target.value)} className="h-9 w-14 cursor-pointer rounded border border-slate-300" aria-label={rotulo} />
          <code className="text-xs">{cor}</code>
          <span className="rounded px-3 py-1 text-sm text-white" style={{ backgroundColor: cor }}>Texto de exemplo</span>
          {razao < CONTRASTE_MINIMO && (
            <span className="text-xs text-red-700">Cor clara demais para texto branco ({razao.toFixed(1)}:1). Escolha um tom mais escuro.</span>
          )}
        </div>
      ) : (
        <p className="text-xs text-slate-500">Usando a cor padrão.</p>
      )}
    </div>
  );
}

/** Campos de identidade visual: timbrado (cabeçalho e rodapé) e cores. */
export function CamposIdentidade({
  inicial,
  explicacao,
}: {
  inicial?: { timbradoCabecalho: string | null; timbradoRodape: string | null; corPrimaria: string | null; corSecundaria: string | null } | null;
  explicacao: string;
}) {
  return (
    <fieldset className="space-y-3 rounded-md border border-slate-200 p-3" data-identidade>
      <legend className="px-1 font-semibold">Identidade visual: timbrado e cores</legend>
      <p className="text-sm text-slate-600">{explicacao}</p>
      <div className="grid gap-4 md:grid-cols-2">
        <CampoImagem nome="timbradoCabecalho" rotulo="Cabeçalho do timbrado" dica="PNG ou JPEG, até 1 MB." inicial={inicial?.timbradoCabecalho ?? null} />
        <CampoImagem nome="timbradoRodape" rotulo="Rodapé do timbrado (opcional)" dica="Endereço, telefones, site." inicial={inicial?.timbradoRodape ?? null} />
      </div>
      <div className="grid gap-4 md:grid-cols-2">
        <CampoCor nome="corPrimaria" rotulo="Cor principal (botões e destaques)" inicial={inicial?.corPrimaria ?? null} padrao="#8a6a33" />
        <CampoCor nome="corSecundaria" rotulo="Cor do menu lateral" inicial={inicial?.corSecundaria ?? null} padrao="#2e2a25" />
      </div>
    </fieldset>
  );
}
