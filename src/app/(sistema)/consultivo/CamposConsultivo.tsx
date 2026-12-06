import type { Consultivo } from "@prisma/client";
import { AREAS } from "@/lib/rotulos";
import { COBRANCAS, STATUS_CONSULTIVO, TIPOS_SERVICO } from "@/lib/consultivo";
import { paraCampoData } from "@/lib/formatos";

type Opcao = { id: string; nome: string };

export function CamposConsultivo({
  caso,
  clientes,
  advogados,
  clienteInicial = "",
  responsavelPadrao,
}: {
  caso?: Consultivo;
  clientes: Opcao[];
  advogados: Opcao[];
  clienteInicial?: string;
  responsavelPadrao: string;
}) {
  const n = (v: { toString(): string } | null | undefined) => (v == null ? "" : v.toString().replace(".", ","));
  return (
    <div className="grid gap-4 md:grid-cols-2">
      <div className="md:col-span-2">
        <label className="rotulo" htmlFor="titulo">Caso ou demanda</label>
        <input id="titulo" name="titulo" required defaultValue={caso?.titulo} placeholder="Ex.: Constituição de holding familiar" className="campo" />
      </div>
      <div>
        <label className="rotulo" htmlFor="clienteId">Cliente</label>
        <select id="clienteId" name="clienteId" required defaultValue={caso?.clienteId ?? clienteInicial} className="campo">
          <option value="">Escolha</option>
          {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
        </select>
      </div>
      <div>
        <label className="rotulo" htmlFor="responsavelId">Responsável</label>
        <select id="responsavelId" name="responsavelId" defaultValue={caso?.responsavelId ?? responsavelPadrao} className="campo">
          {advogados.map((a) => <option key={a.id} value={a.id}>{a.nome}</option>)}
        </select>
      </div>
      <div>
        <label className="rotulo" htmlFor="tipoServico">Tipo de serviço</label>
        <select id="tipoServico" name="tipoServico" defaultValue={caso?.tipoServico ?? "Parecer"} className="campo">
          {[...new Set([...TIPOS_SERVICO, ...(caso ? [caso.tipoServico] : [])])].map((t) => <option key={t}>{t}</option>)}
        </select>
      </div>
      <div>
        <label className="rotulo" htmlFor="area">Área</label>
        <select id="area" name="area" defaultValue={caso?.area ?? "CIVEL"} className="campo">
          {Object.entries(AREAS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
        </select>
      </div>
      {caso && (
        <div>
          <label className="rotulo" htmlFor="status">Situação</label>
          <select id="status" name="status" defaultValue={caso.status} className="campo">
            {Object.entries(STATUS_CONSULTIVO).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
          </select>
        </div>
      )}
      <div>
        <label className="rotulo" htmlFor="prazoEntrega">Prazo de entrega ao cliente</label>
        <input id="prazoEntrega" name="prazoEntrega" type="date" defaultValue={paraCampoData(caso?.prazoEntrega)} className="campo" />
      </div>
      <div>
        <label className="rotulo" htmlFor="cobranca">Forma de cobrança</label>
        <select id="cobranca" name="cobranca" defaultValue={caso?.cobranca ?? "POR_HORA"} className="campo">
          {Object.entries(COBRANCAS).map(([v, r]) => <option key={v} value={v}>{r}</option>)}
        </select>
      </div>
      <div className="grid grid-cols-3 gap-2">
        <div>
          <label className="rotulo" htmlFor="valorHora">Valor da hora</label>
          <input id="valorHora" name="valorHora" inputMode="decimal" defaultValue={n(caso?.valorHora)} placeholder="R$" className="campo" />
        </div>
        <div>
          <label className="rotulo" htmlFor="valorFixo">Valor fixo</label>
          <input id="valorFixo" name="valorFixo" inputMode="decimal" defaultValue={n(caso?.valorFixo)} placeholder="R$" className="campo" />
        </div>
        <div>
          <label className="rotulo" htmlFor="horasEstimadas">Horas previstas</label>
          <input id="horasEstimadas" name="horasEstimadas" inputMode="decimal" defaultValue={n(caso?.horasEstimadas)} className="campo" />
        </div>
      </div>
      <div>
        <label className="rotulo" htmlFor="pasta">Pasta</label>
        <input id="pasta" name="pasta" defaultValue={caso?.pasta ?? ""} className="campo" />
      </div>
      <div className="md:col-span-2">
        <label className="rotulo" htmlFor="descricao">Escopo e observações</label>
        <textarea id="descricao" name="descricao" rows={3} defaultValue={caso?.descricao ?? ""} className="campo" />
      </div>
    </div>
  );
}
