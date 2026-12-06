"use client";

import { useState } from "react";
import { PreviaModelo, ReferenciasModelo } from "@/components/PreviaModelo";
import { exemploPreenchido } from "@/lib/modelos";

export type ModeloParaGerar = {
  id: string;
  nome: string;
  categoria: string | null;
  descricao: string | null;
  conteudo: string;
  livres: { campo: string; rotulo: string; exemplo?: string }[];
  usaProcesso: boolean;
  usaCaso: boolean;
  referencias: { texto: string; url: string }[];
};

export function GerarDocumento({
  modelos,
  clientes,
  processos,
  consultivos,
  clienteInicial,
  processoInicial,
  consultivoInicial,
  modeloInicial,
}: {
  modelos: ModeloParaGerar[];
  clientes: { id: string; nome: string }[];
  processos: { id: string; titulo: string; clientes: string[] }[];
  consultivos: { id: string; titulo: string; clienteId: string }[];
  clienteInicial: string;
  processoInicial: string;
  consultivoInicial: string;
  modeloInicial: string;
}) {
  const [modeloId, setModeloId] = useState(modelos.some((m) => m.id === modeloInicial) ? modeloInicial : (modelos[0]?.id ?? ""));
  const [processo, setProcesso] = useState(processoInicial);
  const [consultivo, setConsultivo] = useState(consultivoInicial);
  const [cliente, setCliente] = useState(
    clienteInicial ||
      processos.find((p) => p.id === processoInicial)?.clientes[0] ||
      consultivos.find((c) => c.id === consultivoInicial)?.clienteId ||
      "",
  );
  const modelo = modelos.find((m) => m.id === modeloId);
  const processosDoCliente = cliente ? processos.filter((p) => p.clientes.includes(cliente)) : processos;
  const casosDoCliente = cliente ? consultivos.filter((c) => c.clienteId === cliente) : consultivos;
  const categorias = [...new Set(modelos.map((m) => m.categoria ?? "Outros"))];

  if (!modelos.length) return null;
  return (
    <form method="post" action="/documentos/gerar" className="cartao space-y-4" data-gerar>
      <h2 className="font-semibold">Gerar documento no timbrado</h2>
      <div className="grid gap-4 md:grid-cols-2">
        <div className="md:col-span-2">
          <label className="rotulo" htmlFor="modelo">Modelo</label>
          <select id="modelo" name="modelo" value={modeloId} onChange={(e) => setModeloId(e.target.value)} className="campo">
            {categorias.map((cat) => (
              <optgroup key={cat} label={cat}>
                {modelos.filter((m) => (m.categoria ?? "Outros") === cat).map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
              </optgroup>
            ))}
          </select>
          {modelo?.descricao && <p className="mt-1 text-xs text-slate-600">{modelo.descricao}</p>}
        </div>
        <div>
          <label className="rotulo" htmlFor="cliente">Cliente</label>
          <select id="cliente" name="cliente" value={cliente} onChange={(e) => { setCliente(e.target.value); setProcesso(""); setConsultivo(""); }} className="campo">
            <option value="">Nenhum</option>
            {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </div>
        {(modelo?.usaProcesso || !modelo?.usaCaso) && (
          <div>
            <label className="rotulo" htmlFor="processo">Processo</label>
            <select id="processo" name="processo" value={processo} onChange={(e) => setProcesso(e.target.value)} className="campo">
              <option value="">Nenhum</option>
              {processosDoCliente.map((p) => <option key={p.id} value={p.id}>{p.titulo}</option>)}
            </select>
          </div>
        )}
        {(modelo?.usaCaso || !modelo?.usaProcesso) && (
          <div>
            <label className="rotulo" htmlFor="consultivo">Caso do consultivo</label>
            <select id="consultivo" name="consultivo" value={consultivo} onChange={(e) => setConsultivo(e.target.value)} className="campo">
              <option value="">Nenhum</option>
              {casosDoCliente.map((c) => <option key={c.id} value={c.id}>{c.titulo}</option>)}
            </select>
          </div>
        )}
      </div>

      {modelo && modelo.livres.length > 0 && (
        <fieldset className="space-y-3 rounded-md border border-slate-200 p-3" data-campos-livres>
          <legend className="px-1 text-sm font-semibold">Dados a completar neste documento</legend>
          <p className="text-xs text-slate-500">Não vêm do cadastro. O que ficar em branco sai em vermelho como [PREENCHER] para completar no Word.</p>
          <div className="grid gap-3 md:grid-cols-2">
            {modelo.livres.map((l) => (
              <div key={l.campo}>
                <label className="rotulo" htmlFor={`livre.${l.campo}`}>{l.rotulo}</label>
                <input id={`livre.${l.campo}`} name={`livre.${l.campo}`} className="campo" placeholder={l.exemplo ? `Ex.: ${l.exemplo}` : undefined} />
              </div>
            ))}
          </div>
        </fieldset>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button className="botao">Baixar em Word</button>
        {modelo && <a href={`/documentos/gerar?modelo=${modelo.id}&exemplo=1`} className="botao-secundario">Exemplo preenchido em Word</a>}
      </div>
      <p className="text-xs text-slate-500">Os dados vêm do cadastro do cliente, do processo ou do caso. Campos sem informação saem em vermelho como [PREENCHER: ...] para completar no Word.</p>

      {modelo && (
        <details className="space-y-2">
          <summary className="cursor-pointer text-sm font-medium">Ver exemplo de preenchimento (dados fictícios)</summary>
          <div className="mt-2 space-y-3">
            <PreviaModelo texto={exemploPreenchido(modelo.conteudo)} />
            <ReferenciasModelo referencias={modelo.referencias} />
          </div>
        </details>
      )}
    </form>
  );
}
