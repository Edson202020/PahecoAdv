"use client";

import { useActionState, useState } from "react";
import { Formulario, type EstadoForm } from "@/components/Formulario";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { PreviaModelo } from "@/components/PreviaModelo";
import { camposLivres, exemploPreenchido, rotuloCampo } from "@/lib/modelos";
import type { EstadoImportacao } from "../../acoes";

type Modelo = { nome: string; categoria: string | null; descricao: string | null; conteudo: string } | null;

export function EditorModelo({
  modelo,
  salvar,
  importar,
  categorias,
}: {
  modelo: Modelo;
  salvar: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;
  importar: (estado: EstadoImportacao, dados: FormData) => Promise<EstadoImportacao>;
  categorias: string[];
}) {
  const [texto, setTexto] = useState(modelo?.conteudo ?? "");
  const [nome, setNome] = useState(modelo?.nome ?? "");
  const [comExemplo, setComExemplo] = useState(true);
  const [importado, executarImportacao, importando] = useActionState(async (anterior: EstadoImportacao, dados: FormData) => {
    const r = await importar(anterior, dados);
    if (r.texto) {
      if (texto.trim() && !window.confirm("Substituir o texto atual pelo documento importado?")) return { ...r, texto: undefined, origem: undefined };
      setTexto(r.texto);
      if (r.nome && !nome.trim()) setNome(r.nome);
    }
    return r;
  }, {});
  const livres = camposLivres(texto);

  return (
    <div className="space-y-4">
      <details className="cartao" open={!modelo} data-importar>
        <summary className="cursor-pointer font-semibold">Buscar documento na pasta ou na nuvem</summary>
        <form action={executarImportacao} className="mt-3 space-y-3" aria-busy={importando}>
          <div className="grid gap-4 md:grid-cols-2">
            <div>
              <label className="rotulo" htmlFor="arquivo">Arquivo do computador (.docx ou .txt)</label>
              <input id="arquivo" name="arquivo" type="file" accept=".docx,.txt,.md,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain" className="campo" />
              <p className="mt-1 text-xs text-slate-500">Abre a pasta do computador, inclusive as pastas sincronizadas do Google Drive, OneDrive ou Dropbox.</p>
            </div>
            <div>
              <label className="rotulo" htmlFor="link">Ou link da nuvem</label>
              <input id="link" name="link" type="url" placeholder="https://docs.google.com/document/d/..." className="campo" />
              <p className="mt-1 text-xs text-slate-500">Google Docs, Google Drive, OneDrive, SharePoint ou Dropbox, compartilhado como &quot;qualquer pessoa com o link&quot;.</p>
            </div>
          </div>
          <button className="botao-secundario" disabled={importando}>{importando ? "Lendo o documento..." : "Importar texto"}</button>
          {importado.erro && <p className="text-sm text-red-700" role="alert">{importado.erro}</p>}
          {importado.origem && <p className="text-sm text-green-700" role="status">Texto importado de {importado.origem}. Confira a formatação e troque os dados do cliente por campos, como {"{{cliente.nome}}"}.</p>}
          <p className="text-xs text-slate-500">Do Word, vêm o texto, o negrito, o sublinhado, os títulos e as linhas centralizadas. Tabelas e imagens não são trazidas; o timbrado é aplicado na geração.</p>
        </form>
      </details>

      <Formulario acao={salvar} className="cartao space-y-4">
        <div className="grid gap-4 md:grid-cols-2">
          <div><label className="rotulo" htmlFor="nome">Nome</label><input id="nome" name="nome" required value={nome} onChange={(e) => setNome(e.target.value)} className="campo" /></div>
          <div>
            <label className="rotulo" htmlFor="categoria">Categoria</label>
            <input id="categoria" name="categoria" list="categorias" defaultValue={modelo?.categoria ?? ""} className="campo" placeholder="Procurações, Declarações, Contratos..." />
            <datalist id="categorias">{categorias.map((c) => <option key={c} value={c} />)}</datalist>
          </div>
          <div className="md:col-span-2">
            <label className="rotulo" htmlFor="descricao">Orientação de uso (opcional)</label>
            <input id="descricao" name="descricao" defaultValue={modelo?.descricao ?? ""} className="campo" placeholder="Quando usar e o que conferir antes de colher a assinatura" />
          </div>
        </div>
        <div className="grid gap-4 lg:grid-cols-2">
          <div>
            <label className="rotulo" htmlFor="conteudo">Texto do modelo</label>
            <textarea id="conteudo" name="conteudo" rows={24} required value={texto} onChange={(e) => setTexto(e.target.value)} className="campo font-mono text-xs" />
          </div>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="rotulo">Prévia</span>
              <label className="flex items-center gap-1 text-xs">
                <input type="checkbox" checked={comExemplo} onChange={(e) => setComExemplo(e.target.checked)} /> Com exemplo de preenchimento
              </label>
            </div>
            <PreviaModelo texto={comExemplo ? exemploPreenchido(texto) : texto} />
          </div>
        </div>
        {livres.length > 0 && (
          <p className="text-xs text-slate-600" data-livres>
            Campos que serão pedidos na hora de gerar: {livres.map((c) => rotuloCampo(c)).join("; ")}.
          </p>
        )}
        <BotaoEnviar>Salvar modelo</BotaoEnviar>
      </Formulario>
    </div>
  );
}
