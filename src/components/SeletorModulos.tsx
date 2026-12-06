"use client";

import { useState } from "react";
import { MODULOS } from "@/lib/modulos";

/**
 * Caixas de seleção dos módulos. Os principais vêm marcados e travados; Publicações acompanha Processos.
 * `disponiveis` limita aos módulos que o escritório habilitou.
 */
export function SeletorModulos({ marcados, disponiveis }: { marcados: string[]; disponiveis?: string[] }) {
  const [sel, setSel] = useState(() => new Set(marcados));
  const lista = MODULOS.filter((m) => m.principal || !disponiveis || disponiveis.includes(m.id));
  const alternar = (id: string, on: boolean) =>
    setSel((s) => {
      const n = new Set(s);
      if (on) n.add(id);
      else n.delete(id);
      return n;
    });
  return (
    <fieldset>
      <legend className="rotulo">Módulos</legend>
      <div className="mt-1 grid gap-x-4 gap-y-1 text-sm sm:grid-cols-2 lg:grid-cols-3">
        {lista.map((m) => {
          const auto = m.automaticoCom ? sel.has(m.automaticoCom) : false;
          const travado = m.principal || Boolean(m.automaticoCom);
          const marcado = m.principal || (m.automaticoCom ? auto : sel.has(m.id));
          return (
            <label key={m.id} className={`flex items-start gap-2 ${travado ? "text-slate-600" : ""}`} title={m.descricao}>
              <input
                type="checkbox"
                name={travado ? undefined : "modulos"}
                value={m.id}
                checked={marcado}
                disabled={travado}
                onChange={(e) => alternar(m.id, e.target.checked)}
                className="mt-1"
              />
              <span>
                {m.nome}
                {m.principal && <span className="ml-1 text-xs text-slate-500">(principal, sempre incluído)</span>}
                {m.automaticoCom && <span className="ml-1 text-xs text-slate-500">(automático com Processos)</span>}
              </span>
            </label>
          );
        })}
      </div>
    </fieldset>
  );
}
