"use client";

import { useState } from "react";
import { CampoBusca } from "@/components/CampoBusca";

type Escolha = { id: string; rotulo: string } | null;

export function GerarDocumento({
  modelos,
  clienteInicial,
  processoInicial,
}: {
  modelos: { id: string; nome: string }[];
  clienteInicial: Escolha;
  processoInicial: Escolha;
}) {
  const [modelo, setModelo] = useState(modelos[0]?.id ?? "");
  const [cliente, setCliente] = useState<Escolha>(clienteInicial);
  const [processo, setProcesso] = useState<Escolha>(processoInicial);
  // Muda a chave para recriar o campo quando a escolha vem do outro campo.
  const [versao, setVersao] = useState(0);
  const link = `/documentos/gerar?${new URLSearchParams({ modelo, ...(cliente && { cliente: cliente.id }), ...(processo && { processo: processo.id }) })}`;

  return (
    <section className="cartao space-y-4">
      <h2 className="font-semibold">Gerar documento no timbrado</h2>
      <div className="grid gap-4 md:grid-cols-3">
        <div>
          <label className="rotulo" htmlFor="modelo">Modelo</label>
          <select id="modelo" value={modelo} onChange={(e) => setModelo(e.target.value)} className="campo">
            {modelos.map((m) => <option key={m.id} value={m.id}>{m.nome}</option>)}
          </select>
        </div>
        <div>
          <label className="rotulo" htmlFor="cliente">Cliente</label>
          <CampoBusca
            key={`c${versao}`}
            id="cliente"
            name="cliente"
            tipo="clientes"
            placeholder="Nome ou CPF/CNPJ"
            inicial={cliente}
            aoEscolher={(item) => {
              setCliente(item && { id: item.id, rotulo: item.rotulo });
              setProcesso(null);
              setVersao((v) => v + 1);
            }}
          />
        </div>
        <div>
          <label className="rotulo" htmlFor="processo">Processo</label>
          <CampoBusca
            key={`p${versao}`}
            id="processo"
            name="processo"
            tipo="processos"
            placeholder={cliente ? "Processos deste cliente" : "Título, pasta ou número"}
            filtro={{ ativos: "1", ...(cliente && { cliente: cliente.id }) }}
            inicial={processo}
            aoEscolher={(item) => {
              setProcesso(item && { id: item.id, rotulo: item.rotulo });
              if (item?.clienteId && !cliente) {
                setCliente({ id: item.clienteId, rotulo: item.clienteNome ?? "" });
                setVersao((v) => v + 1);
              }
            }}
          />
        </div>
      </div>
      {modelo ? (
        <a href={link} className="botao">Baixar em Word</a>
      ) : (
        <p className="text-sm text-slate-500">Cadastre um modelo para gerar documentos.</p>
      )}
      <p className="text-xs text-slate-500">Campos sem informação no cadastro saem em vermelho como [PREENCHER: ...] para completar no Word.</p>
    </section>
  );
}
