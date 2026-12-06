"use client";

import { useActionState, useState } from "react";
import type { EstadoNotebook } from "@/app/(sistema)/agentes/acoes";
import { MensagemErro } from "./Erro";

type Opcao = { id: string; nome: string };

/** Prepara as instruções do agente para colar no caderno do NotebookLM (que não tem API de consulta). */
export function PainelNotebookLM({
  acao,
  agentes,
  tarefas,
}: {
  acao: (e: EstadoNotebook, d: FormData) => Promise<EstadoNotebook>;
  agentes: Opcao[];
  tarefas: string[];
}) {
  const [estado, executar, pendente] = useActionState(acao, {});
  const [copiado, setCopiado] = useState(false);
  const copiar = async () => {
    if (!estado.texto) return;
    try {
      await navigator.clipboard.writeText(estado.texto);
      setCopiado(true);
    } catch {
      setCopiado(false);
    }
  };
  return (
    <div className="space-y-3">
      <form action={executar} className="space-y-3" aria-busy={pendente} onSubmit={() => setCopiado(false)}>
        <MensagemErro mensagem={estado.erro} />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block">
            <span className="rotulo">Agente</span>
            <select name="agente" className="campo">{agentes.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}</select>
          </label>
          <label className="block">
            <span className="rotulo">Tarefa</span>
            <select name="tarefa" className="campo">{tarefas.map((t) => <option key={t}>{t}</option>)}</select>
          </label>
        </div>
        <label className="block">
          <span className="rotulo">Pedido</span>
          <textarea name="pergunta" rows={3} className="campo" required minLength={10} placeholder="O que o caderno deve analisar com base nos documentos carregados nele" />
        </label>
        <label className="flex items-center gap-2 text-sm">
          <input type="checkbox" name="incluirDados" value="1" defaultChecked /> Incluir os dados cadastrados da pasta (sem CPF, RG, endereço ou contatos)
        </label>
        <button type="submit" className="botao-secundario" disabled={pendente}>Preparar para o NotebookLM</button>
      </form>
      {estado.texto && (
        <div className="space-y-2">
          <textarea readOnly value={estado.texto} rows={8} className="campo font-mono text-xs" aria-label="Instruções para o NotebookLM" />
          <div className="flex flex-wrap items-center gap-3 text-sm">
            <button type="button" className="botao" onClick={copiar}>{copiado ? "Copiado" : "Copiar instruções"}</button>
            {estado.url && <a href={estado.url} target="_blank" rel="noopener noreferrer" className="link">Abrir o caderno no NotebookLM</a>}
          </div>
          <p className="text-xs text-slate-500">Cole no chat do caderno. A resposta fica no NotebookLM e não volta para o histórico desta pasta.</p>
        </div>
      )}
    </div>
  );
}
