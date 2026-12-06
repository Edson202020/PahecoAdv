"use client";

import { useState } from "react";
import { Formulario, type EstadoForm } from "./Formulario";
import { BotaoEnviar } from "./BotaoEnviar";

type Opcao = { id: string; nome: string };

/** Pedido ao agente do núcleo ou à reunião de agentes. */
export function FormConsultaAgentes({
  acao,
  nucleo,
  todos,
  tarefas,
  sistemas,
}: {
  acao: (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;
  nucleo: Opcao[];
  todos: Opcao[];
  tarefas: string[];
  sistemas: { id: string; nome: string; detalhe: string; padrao: boolean }[];
}) {
  const [modo, setModo] = useState<"individual" | "reuniao">(nucleo.length > 1 ? "reuniao" : "individual");
  const outros = todos.filter((t) => !nucleo.some((n) => n.id === t.id));
  return (
    <Formulario acao={acao} className="group space-y-3">
      <div className="flex flex-wrap gap-4 text-sm">
        <label className="flex items-center gap-2">
          <input type="radio" name="modo" value="individual" checked={modo === "individual"} onChange={() => setModo("individual")} />
          Um agente
        </label>
        <label className="flex items-center gap-2">
          <input type="radio" name="modo" value="reuniao" checked={modo === "reuniao"} onChange={() => setModo("reuniao")} disabled={nucleo.length < 2} />
          Reunião do núcleo {nucleo.length < 2 && <span className="text-xs text-slate-500">(marque dois ou mais agentes no núcleo)</span>}
        </label>
      </div>

      {modo === "individual" ? (
        <label className="block">
          <span className="rotulo">Agente</span>
          <select name="agente" className="campo" defaultValue={nucleo[0]?.id ?? ""} required>
            {nucleo.length > 0 && (
              <optgroup label="Núcleo desta pasta">
                {nucleo.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
              </optgroup>
            )}
            <optgroup label="Demais especialistas">
              {outros.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
            </optgroup>
          </select>
        </label>
      ) : (
        <fieldset>
          <legend className="rotulo">Participantes da reunião</legend>
          <div className="mt-1 flex flex-wrap gap-3 text-sm">
            {nucleo.map((a) => (
              <label key={a.id} className="flex items-center gap-2">
                <input type="checkbox" name="participantes" value={a.id} defaultChecked />
                {a.nome}
              </label>
            ))}
          </div>
        </fieldset>
      )}

      <fieldset>
        <legend className="rotulo">Sistema de IA {sistemas.length > 1 && <span className="font-normal text-slate-500">(marque mais de um para comparar as respostas)</span>}</legend>
        <div className="mt-1 flex flex-wrap gap-3 text-sm">
          {sistemas.map((s, i) => (
            <label key={s.id} className="flex items-center gap-2" title={s.detalhe}>
              <input type="checkbox" name="sistemas" value={s.id} defaultChecked={s.padrao || (i === 0 && !sistemas.some((x) => x.padrao))} />
              {s.nome} <span className="text-xs text-slate-500">{s.detalhe}</span>
            </label>
          ))}
        </div>
      </fieldset>

      <label className="block">
        <span className="rotulo">Tarefa</span>
        <select name="tarefa" className="campo" defaultValue={tarefas[0]}>
          {tarefas.map((t) => <option key={t}>{t}</option>)}
        </select>
      </label>
      <label className="block">
        <span className="rotulo">Pedido e fatos relevantes</span>
        <textarea name="pergunta" rows={5} className="campo" required minLength={10} placeholder="Descreva o que precisa: fatos, documentos disponíveis, tese pretendida, prazo..." />
      </label>
      <label className="flex items-center gap-2 text-sm">
        <input type="checkbox" name="incluirDados" value="1" defaultChecked />
        Incluir os dados cadastrados da pasta (sem CPF, RG, endereço ou contatos)
      </label>
      <div className="flex items-center gap-3">
        <BotaoEnviar>{modo === "reuniao" ? "Reunir agentes" : "Consultar agente"}</BotaoEnviar>
        <span className="hidden text-sm text-slate-600 group-aria-busy:inline">
          Consultando{modo === "reuniao" ? " os agentes e preparando a síntese" : ""}. Pode levar alguns minutos.
        </span>
      </div>
    </Formulario>
  );
}
