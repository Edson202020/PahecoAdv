import { redirect } from "next/navigation";
import { db } from "@/lib/db";
import { usuarioAtual } from "@/lib/auth";
import { pode } from "@/lib/permissoes";
import { Formulario } from "@/components/Formulario";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { criarCalculo } from "../acoes";

export default async function NovoCalculo({
  searchParams,
}: {
  searchParams: Promise<{ cliente?: string; processo?: string; consultivo?: string }>;
}) {
  const usuario = await usuarioAtual();
  if (!pode(usuario.perfil, "financeiro:ver")) redirect("/");
  const { cliente = "", processo = "", consultivo = "" } = await searchParams;
  const [clientes, processos, consultivos] = await Promise.all([
    db.cliente.findMany({ where: { ehCliente: true }, select: { id: true, nome: true }, orderBy: { nome: "asc" } }),
    db.processo.findMany({ where: { status: { in: ["ATIVO", "SUSPENSO"] } }, select: { id: true, titulo: true, numeroCnj: true }, orderBy: { titulo: "asc" } }),
    db.consultivo.findMany({ where: { status: { notIn: ["CANCELADO"] } }, select: { id: true, titulo: true, cliente: { select: { nome: true } } }, orderBy: { titulo: "asc" } }),
  ]);

  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-2xl font-semibold">Novo cálculo de honorários</h1>
      <p className="text-sm text-slate-600">
        Vincule ao cliente e, se for o caso, à pasta do processo ou do caso consultivo: assim as horas do timesheet podem ser
        importadas e, depois da aprovação, o cálculo aparece na pasta e os valores vão para o financeiro.
      </p>
      <Formulario acao={criarCalculo} className="cartao space-y-4">
        <div>
          <label className="rotulo" htmlFor="titulo">Título</label>
          <input id="titulo" name="titulo" required placeholder="Ex.: Proposta de honorários para holding familiar" className="campo" />
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="rotulo" htmlFor="clienteId">Cliente</label>
            <select id="clienteId" name="clienteId" defaultValue={cliente} className="campo">
              <option value="">Da pasta escolhida</option>
              {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
            </select>
          </div>
          <div>
            <label className="rotulo" htmlFor="processoId">Processo (opcional)</label>
            <select id="processoId" name="processoId" defaultValue={processo} className="campo">
              <option value="">Nenhum</option>
              {processos.map((p) => <option key={p.id} value={p.id}>{p.titulo}{p.numeroCnj ? ` (${p.numeroCnj})` : ""}</option>)}
            </select>
          </div>
          <div>
            <label className="rotulo" htmlFor="consultivoId">Caso consultivo (opcional)</label>
            <select id="consultivoId" name="consultivoId" defaultValue={consultivo} className="campo">
              <option value="">Nenhum</option>
              {consultivos.map((c) => <option key={c.id} value={c.id}>{c.titulo} · {c.cliente.nome}</option>)}
            </select>
          </div>
        </div>
        <div className="grid gap-4 md:grid-cols-3">
          <div>
            <label className="rotulo" htmlFor="validade">Validade da proposta</label>
            <input id="validade" name="validade" type="date" className="campo" />
          </div>
          <div className="md:col-span-2">
            <label className="rotulo" htmlFor="observacoes">Observações</label>
            <input id="observacoes" name="observacoes" className="campo" />
          </div>
        </div>
        <BotaoEnviar>Criar e incluir os itens</BotaoEnviar>
      </Formulario>
    </div>
  );
}
