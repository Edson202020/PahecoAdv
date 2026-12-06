"use client";

import { useState } from "react";

export type ItemRolagem = { id: string; nome: string; detalhe?: string; destaque?: string };

/**
 * Lista de seleção múltipla com barra de rolagem, no lugar de uma grade de caixas.
 * Cada linha marcada fica destacada; o formulário recebe os valores em `nome` como caixas comuns.
 */
export function ListaRolagem({
  nome,
  itens,
  marcados,
  rotulo,
  filtro = "Filtrar",
  altura = "max-h-56",
}: {
  nome: string;
  itens: ItemRolagem[];
  marcados: string[];
  rotulo: string;
  filtro?: string;
  altura?: string;
}) {
  const [sel, setSel] = useState<Set<string>>(() => new Set(marcados));
  const [busca, setBusca] = useState("");
  const termo = normalizar(busca);
  const visiveis = itens.filter((i) => !termo || normalizar(i.nome).includes(termo));
  const escolhidos = itens.filter((i) => sel.has(i.id));

  function alternar(id: string, ligado: boolean) {
    setSel((s) => {
      const n = new Set(s);
      if (ligado) n.add(id);
      else n.delete(id);
      return n;
    });
  }

  return (
    <div className="rounded-md border border-slate-300 bg-white" data-lista-rolagem={nome}>
      <div className="flex flex-wrap items-center gap-2 border-b border-slate-200 p-2">
        <input
          type="search"
          value={busca}
          onChange={(e) => setBusca(e.target.value)}
          placeholder={filtro}
          aria-label={`${filtro}: ${rotulo}`}
          className="min-w-0 flex-1 rounded border border-slate-200 px-2 py-1 text-sm focus:border-marca-600 focus:outline-none"
        />
        <span className="text-xs text-slate-500">{sel.size} de {itens.length} marcados</span>
      </div>
      <div role="group" aria-label={rotulo} className={`${altura} overflow-y-auto`}>
        {itens.map((i) => {
          const ligado = sel.has(i.id);
          return (
            <label
              key={i.id}
              title={i.detalhe}
              className={`flex cursor-pointer items-start gap-2 border-b border-slate-100 px-3 py-1.5 text-sm last:border-b-0 has-[:focus-visible]:ring-2 has-[:focus-visible]:ring-inset has-[:focus-visible]:ring-marca-600 ${
                visiveis.includes(i) ? "" : "hidden"
              } ${ligado ? "bg-marca-50 font-medium text-marca-900" : "hover:bg-slate-50"}`}
            >
              <input
                type="checkbox"
                name={nome}
                value={i.id}
                checked={ligado}
                onChange={(e) => alternar(i.id, e.target.checked)}
                className="sr-only"
              />
              <span aria-hidden className={`mt-0.5 w-4 shrink-0 text-center ${ligado ? "text-marca-700" : "text-transparent"}`}>✓</span>
              <span className="min-w-0 flex-1">
                {i.nome}
                {i.destaque && <span className="ml-1 text-xs font-normal text-slate-500">({i.destaque})</span>}
              </span>
            </label>
          );
        })}
        {visiveis.length === 0 && <p className="px-3 py-2 text-sm text-slate-500">Nada encontrado.</p>}
      </div>
      {escolhidos.length > 0 && (
        <p className="border-t border-slate-200 px-3 py-1.5 text-xs text-slate-600">
          <span className="font-medium">Marcados:</span> {escolhidos.map((i) => i.nome).join("; ")}
        </p>
      )}
    </div>
  );
}

const normalizar = (s: string) => s.normalize("NFD").replace(/[̀-ͯ]/g, "").toLowerCase().trim();
