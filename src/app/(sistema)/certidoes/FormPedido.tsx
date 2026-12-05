"use client";

import { useState } from "react";
import { Formulario } from "@/components/Formulario";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { dadosFaltantes, listarFaltantes, ORGAOS_CERTIDAO, type DadoCertidao } from "@/lib/certidoes";
import { validarCnpj, validarCpf } from "@/lib/formatos";
import { criarPedido } from "./acoes";

export interface DadosIniciais {
  clienteId: string;
  tipo: "FISICA" | "JURIDICA";
  nome: string;
  cpfCnpj: string;
  rg: string;
  nascimento: string;
  mae: string;
  pai: string;
  endereco: string;
}

const GRUPOS = [...new Set(ORGAOS_CERTIDAO.map((o) => o.grupo))];

export function FormPedido({ inicial }: { inicial: DadosIniciais }) {
  const [d, setD] = useState(inicial);
  const [marcados, setMarcados] = useState<string[]>([]);
  const pj = d.tipo === "JURIDICA";
  const orgaos = ORGAOS_CERTIDAO.filter((o) => !o.somentePJ || pj);
  const escolhidos = orgaos.filter((o) => marcados.includes(o.codigo));
  const docOk = d.cpfCnpj ? (pj ? validarCnpj(d.cpfCnpj) : validarCpf(d.cpfCnpj)) : null;
  const set = (k: keyof DadosIniciais) => (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setD({ ...d, [k]: e.target.value });
  const campo = (k: keyof DadosIniciais & DadoCertidao | "pai", rotulo: string, tipo = "text", extra = "") => (
    <div className={extra}>
      <label className="rotulo" htmlFor={k}>{rotulo}</label>
      <input id={k} name={k} type={tipo} value={d[k]} onChange={set(k)} className="campo" />
    </div>
  );

  return (
    <Formulario acao={criarPedido}>
      <input type="hidden" name="clienteId" value={d.clienteId} />
      <section className="cartao space-y-3">
        <h2 className="font-semibold">1. Dados do pesquisado</h2>
        <div className="grid gap-3 md:grid-cols-3">
          <div>
            <label className="rotulo" htmlFor="tipo">Tipo</label>
            <select id="tipo" name="tipo" value={d.tipo} onChange={set("tipo")} className="campo">
              <option value="FISICA">Pessoa física</option>
              <option value="JURIDICA">Pessoa jurídica</option>
            </select>
          </div>
          {campo("nome", pj ? "Razão social" : "Nome completo", "text", "md:col-span-2")}
          <div>
            <label className="rotulo" htmlFor="cpfCnpj">{pj ? "CNPJ" : "CPF"}</label>
            <input id="cpfCnpj" name="cpfCnpj" inputMode="numeric" value={d.cpfCnpj} onChange={set("cpfCnpj")} className={`campo ${docOk === false ? "border-red-500" : ""}`} />
            {docOk === false && <p className="mt-1 text-xs text-red-700">Dígitos verificadores não conferem.</p>}
          </div>
          {!pj && campo("rg", "RG")}
          {campo("nascimento", pj ? "Data de abertura" : "Data de nascimento", "date")}
          {!pj && campo("mae", "Nome da mãe")}
          {!pj && campo("pai", "Nome do pai (opcional)")}
          {campo("endereco", "Endereço completo com CEP", "text", "md:col-span-3")}
          <div className="md:col-span-3">
            <label className="rotulo" htmlFor="finalidade">Finalidade (opcional)</label>
            <input id="finalidade" name="finalidade" placeholder="Ex.: compra de imóvel, due diligence, habilitação em leilão" className="campo" />
          </div>
        </div>
        {d.clienteId && (
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" name="atualizarCliente" defaultChecked /> Gravar na ficha do cliente os dados que estavam em branco
          </label>
        )}
      </section>

      <section className="cartao space-y-3">
        <h2 className="font-semibold">2. Onde pesquisar</h2>
        {GRUPOS.map((g) => (
          <div key={g}>
            <p className="mb-1 text-xs font-semibold uppercase text-marca-700">{g}</p>
            <div className="grid gap-1.5 md:grid-cols-2">
              {orgaos.filter((o) => o.grupo === g).map((o) => (
                <label key={o.codigo} className={`flex items-center gap-2 rounded border px-2.5 py-2 text-sm ${marcados.includes(o.codigo) ? "border-marca-600 bg-marca-50" : "border-slate-200"}`}>
                  <input
                    type="checkbox"
                    name="orgaos"
                    value={o.codigo}
                    checked={marcados.includes(o.codigo)}
                    onChange={(e) => setMarcados(e.target.checked ? [...marcados, o.codigo] : marcados.filter((x) => x !== o.codigo))}
                  />
                  {o.nome}
                </label>
              ))}
            </div>
          </div>
        ))}
        <button type="button" className="text-sm underline" onClick={() => setMarcados(marcados.length === orgaos.length ? [] : orgaos.map((o) => o.codigo))}>
          {marcados.length === orgaos.length ? "Limpar seleção" : "Selecionar todos"}
        </button>
      </section>

      <section className="cartao space-y-2">
        <h2 className="font-semibold">3. Conferência dos dados</h2>
        {escolhidos.length === 0 && <p className="text-sm text-slate-500">Escolha os órgãos para ver o que cada um costuma exigir.</p>}
        {escolhidos.map((o) => {
          const falta = dadosFaltantes(o, { ...d, nascimento: d.nascimento });
          return (
            <p key={o.codigo} className="text-sm">
              <b>{o.nome}</b>:{" "}
              {falta.length ? <span className="text-red-700">falta {listarFaltantes(falta)}</span> : <span className="text-green-700">dados completos</span>}
            </p>
          );
        })}
        <p className="text-xs text-slate-500">Os dados exigidos variam e mudam com o tempo. Confira no site de cada órgão antes de pedir.</p>
        <BotaoEnviar>Registrar pedido</BotaoEnviar>
      </section>
    </Formulario>
  );
}
