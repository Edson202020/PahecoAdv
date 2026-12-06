"use client";

import { useState } from "react";
import { Formulario, type EstadoForm } from "./Formulario";
import { BotaoEnviar } from "./BotaoEnviar";
import { AvisoResponsabilidade } from "./AvisoResponsabilidade";

type Prov = { id: string; nome: string; ajuda: string; urlPadrao: string; modeloObrigatorio: boolean };

/** Cadastro de uma conexão com sistema de IA (a chave vai cifrada para o banco e não volta à tela). */
export function FormConexaoIA({ acao, provedores, podeEscritorio }: { acao: (e: EstadoForm, d: FormData) => Promise<EstadoForm>; provedores: Prov[]; podeEscritorio: boolean }) {
  const [prov, setProv] = useState(provedores[0].id);
  const p = provedores.find((x) => x.id === prov)!;
  const notebook = prov === "NOTEBOOKLM";
  return (
    <Formulario acao={acao} limparAoSalvar className="space-y-3">
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="block">
          <span className="rotulo">Sistema de IA</span>
          <select name="provedor" className="campo" value={prov} onChange={(e) => setProv(e.target.value)}>
            {provedores.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
          </select>
        </label>
        <label className="block">
          <span className="rotulo">Vincular a</span>
          <select name="escopo" className="campo" defaultValue="pessoal">
            <option value="pessoal">Meu login (só eu uso)</option>
            {podeEscritorio && <option value="escritorio">Escritório (todos os advogados usam)</option>}
          </select>
        </label>
        <label className="block">
          <span className="rotulo">Nome para identificar</span>
          <input name="nome" className="campo" placeholder={p.nome} />
        </label>
        {!notebook && (
          <label className="block">
            <span className="rotulo">Modelo{p.modeloObrigatorio ? "" : " (opcional)"}</span>
            <input name="modelo" className="campo" required={p.modeloObrigatorio} placeholder={p.modeloObrigatorio ? "Nome do modelo, como aparece na sua conta" : "Deixe em branco para o padrão"} />
          </label>
        )}
        <label className="block sm:col-span-2">
          <span className="rotulo">{notebook ? "Link do NotebookLM ou de um caderno (opcional)" : `Endereço da API${p.urlPadrao ? " (opcional)" : ""}`}</span>
          <input key={prov} name="urlBase" className="campo" required={!p.urlPadrao} placeholder={p.urlPadrao || "https://api.exemplo.com/v1"} />
        </label>
        {!notebook && (
          <label className="block sm:col-span-2">
            <span className="rotulo">Chave de API</span>
            <input name="chave" type="password" autoComplete="off" className="campo" required minLength={8} />
          </label>
        )}
      </div>
      <p className="text-xs text-slate-500">{p.ajuda}{!notebook && " A chave é guardada cifrada e não volta a aparecer; para trocá-la, cadastre de novo."}</p>
      {!notebook && <label className="flex items-center gap-2 text-sm"><input type="checkbox" name="padrao" value="1" /> Usar como padrão nas consultas</label>}
      <AvisoResponsabilidade />
      <BotaoEnviar>Conectar</BotaoEnviar>
    </Formulario>
  );
}
