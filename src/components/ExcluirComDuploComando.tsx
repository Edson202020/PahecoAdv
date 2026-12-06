"use client";

import { useState } from "react";
import { Formulario, type EstadoForm } from "./Formulario";
import { PALAVRA_CONFIRMACAO } from "@/lib/duplo-comando";

/**
 * Exclusão com duplo comando: o primeiro comando abre o painel com as consequências;
 * o segundo exige marcar a ciência e digitar a palavra de confirmação.
 * Quando o escritório desliga o duplo comando para o alvo, basta uma confirmação simples.
 */
export function ExcluirComDuploComando({
  acao,
  rotulo,
  descricao,
  exigeDuplo,
  apagados = [],
  desvinculados = [],
  bloqueio,
  compacto = false,
}: {
  acao: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;
  rotulo: string;
  descricao: string;
  exigeDuplo: boolean;
  apagados?: string[];
  desvinculados?: string[];
  bloqueio?: string;
  compacto?: boolean;
}) {
  const [aberto, setAberto] = useState(false);
  const [ciente, setCiente] = useState(false);
  const [palavra, setPalavra] = useState("");
  const liberado = !exigeDuplo || (ciente && palavra.trim().toUpperCase() === PALAVRA_CONFIRMACAO);

  if (!aberto) {
    return (
      <button
        type="button"
        onClick={() => setAberto(true)}
        className={`botao-secundario border-red-300 text-red-700 hover:bg-red-50 ${compacto ? "px-2 py-1 text-xs" : ""}`}
      >
        {rotulo}
      </button>
    );
  }

  return (
    <div className="w-full space-y-2 rounded-md border border-red-300 bg-red-50 p-3 text-sm text-red-900" role="group" aria-label={rotulo} data-duplo-comando>
      <p className="font-semibold">{rotulo}: {descricao}</p>
      {bloqueio ? (
        <p data-bloqueio>{bloqueio}</p>
      ) : (
        <>
          <p>Esta exclusão <strong>não pode ser desfeita</strong>.</p>
          {apagados.length > 0 && (
            <div>
              <p>Serão apagados junto:</p>
              <ul className="ml-5 list-disc">{apagados.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          )}
          {desvinculados.length > 0 && (
            <div>
              <p>Ficam guardados, mas sem o vínculo:</p>
              <ul className="ml-5 list-disc">{desvinculados.map((x) => <li key={x}>{x}</li>)}</ul>
            </div>
          )}
          <Formulario acao={acao} className="space-y-2">
            {exigeDuplo ? (
              <>
                <label className="flex items-start gap-2">
                  <input type="checkbox" name="ciente" value="1" checked={ciente} onChange={(e) => setCiente(e.target.checked)} className="mt-1" />
                  <span>Estou ciente das consequências e quero excluir.</span>
                </label>
                <label className="block">
                  <span>Para confirmar, digite <strong>{PALAVRA_CONFIRMACAO}</strong>:</span>
                  <input
                    name="confirmacao"
                    value={palavra}
                    onChange={(e) => setPalavra(e.target.value)}
                    autoComplete="off"
                    className="campo mt-1 max-w-48 bg-white"
                  />
                </label>
              </>
            ) : (
              <input type="hidden" name="confirmado" value="1" />
            )}
            <div className="flex flex-wrap gap-2">
              <button type="submit" disabled={!liberado} className="botao bg-red-700 hover:bg-red-800 disabled:opacity-50">
                Excluir definitivamente
              </button>
              <button type="button" className="botao-secundario bg-white" onClick={() => { setAberto(false); setCiente(false); setPalavra(""); }}>
                Desistir
              </button>
            </div>
          </Formulario>
        </>
      )}
      {bloqueio && (
        <button type="button" className="botao-secundario bg-white" onClick={() => setAberto(false)}>Fechar</button>
      )}
    </div>
  );
}
