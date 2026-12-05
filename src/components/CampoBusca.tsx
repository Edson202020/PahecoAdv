"use client";

import { useEffect, useId, useRef, useState } from "react";

export type ItemBusca = { id: string; rotulo: string; detalhe?: string | null; clienteId?: string | null; clienteNome?: string | null };

/**
 * Campo com busca no servidor para escolher um cliente ou processo.
 * Substitui listas com milhares de opções: a página fica leve e nenhum cadastro fica de fora.
 */
export function CampoBusca({
  id,
  name,
  tipo,
  inicial = null,
  vazio = "Nenhum",
  placeholder = "Digite para buscar...",
  filtro,
  aoEscolher,
}: {
  id?: string;
  name: string;
  tipo: "clientes" | "contatos" | "processos";
  inicial?: { id: string; rotulo: string } | null;
  vazio?: string;
  placeholder?: string;
  /** Parâmetros extras da busca, ex.: { cliente: "..." } para processos de um cliente. */
  filtro?: Record<string, string>;
  aoEscolher?: (item: ItemBusca | null) => void;
}) {
  const [escolhido, setEscolhido] = useState(inicial);
  const [texto, setTexto] = useState("");
  const [lista, setLista] = useState<ItemBusca[]>([]);
  const [aberto, setAberto] = useState(false);
  const [destaque, setDestaque] = useState(0);
  const [carregando, setCarregando] = useState(false);
  const caixa = useRef<HTMLDivElement>(null);
  const idLista = useId();
  const chaveFiltro = JSON.stringify(filtro ?? {});

  // Volta ao valor inicial quando o formulário é limpo depois de salvar.
  useEffect(() => {
    const form = caixa.current?.closest("form");
    const limpar = () => { setEscolhido(inicial); setTexto(""); };
    form?.addEventListener("reset", limpar);
    return () => form?.removeEventListener("reset", limpar);
  }, [inicial]);

  useEffect(() => {
    if (!aberto) return;
    const controle = new AbortController();
    const espera = setTimeout(async () => {
      setCarregando(true);
      try {
        const params = new URLSearchParams({ tipo, q: texto, ...JSON.parse(chaveFiltro) });
        const r = await fetch(`/api/busca?${params}`, { signal: controle.signal });
        if (r.ok) { setLista(await r.json()); setDestaque(0); }
      } catch {
        // busca cancelada por nova digitação
      } finally {
        if (!controle.signal.aborted) setCarregando(false);
      }
    }, 250);
    return () => { clearTimeout(espera); controle.abort(); };
  }, [texto, aberto, tipo, chaveFiltro]);

  function escolher(item: ItemBusca | null) {
    setEscolhido(item ? { id: item.id, rotulo: item.rotulo } : null);
    setTexto("");
    setAberto(false);
    aoEscolher?.(item);
  }

  function teclado(e: React.KeyboardEvent<HTMLInputElement>) {
    if (e.key === "ArrowDown") { e.preventDefault(); setAberto(true); setDestaque((d) => Math.min(d + 1, lista.length - 1)); }
    else if (e.key === "ArrowUp") { e.preventDefault(); setDestaque((d) => Math.max(d - 1, 0)); }
    else if (e.key === "Enter") { e.preventDefault(); if (aberto && lista[destaque]) escolher(lista[destaque]); }
    else if (e.key === "Escape") setAberto(false);
  }

  return (
    <div ref={caixa} className="relative" onBlur={(e) => { if (!e.currentTarget.contains(e.relatedTarget)) setAberto(false); }}>
      <input type="hidden" name={name} value={escolhido?.id ?? ""} />
      {escolhido && !aberto ? (
        <div className="campo flex items-center justify-between gap-2">
          <span className="truncate">{escolhido.rotulo}</span>
          <span className="flex shrink-0 gap-2 text-xs">
            <button type="button" className="link" onClick={() => setAberto(true)}>Trocar</button>
            <button type="button" className="link" onClick={() => escolher(null)} aria-label="Remover seleção">Limpar</button>
          </span>
        </div>
      ) : (
        <input
          id={id}
          type="search"
          autoComplete="off"
          value={texto}
          placeholder={escolhido ? escolhido.rotulo : placeholder}
          onChange={(e) => { setTexto(e.target.value); setAberto(true); }}
          onFocus={() => setAberto(true)}
          onKeyDown={teclado}
          autoFocus={!!escolhido}
          className="campo"
          role="combobox"
          aria-expanded={aberto}
          aria-controls={idLista}
          aria-autocomplete="list"
        />
      )}
      {aberto && (
        <ul id={idLista} role="listbox" className="absolute z-20 mt-1 max-h-72 w-full overflow-auto rounded-md border border-slate-200 bg-white py-1 text-sm shadow-lg">
          <li>
            <button type="button" className="w-full px-3 py-1.5 text-left text-slate-500 hover:bg-marca-50" onClick={() => escolher(null)}>
              {vazio}
            </button>
          </li>
          {carregando && !lista.length && <li className="px-3 py-1.5 text-slate-500">Buscando...</li>}
          {!carregando && !lista.length && <li className="px-3 py-1.5 text-slate-500">Nada encontrado.</li>}
          {lista.map((item, i) => (
            <li key={item.id} role="option" aria-selected={i === destaque}>
              <button
                type="button"
                className={`w-full px-3 py-1.5 text-left hover:bg-marca-50 ${i === destaque ? "bg-marca-50" : ""}`}
                onClick={() => escolher(item)}
              >
                {item.rotulo}
                {item.detalhe && <span className="block text-xs text-slate-500">{item.detalhe}</span>}
              </button>
            </li>
          ))}
        </ul>
      )}
    </div>
  );
}
