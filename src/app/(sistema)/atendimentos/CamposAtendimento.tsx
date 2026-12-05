import type { Atendimento } from "@prisma/client";
import { ORIGENS } from "@/lib/atendimentos";
import { paraCampoDataHora } from "@/lib/formatos";
import { CampoBusca } from "@/components/CampoBusca";

export function CamposAtendimento({
  atendimento,
  usuarios,
  cliente = null,
  usuarioPadrao,
}: {
  atendimento?: Atendimento;
  usuarios: { id: string; nome: string }[];
  cliente?: { id: string; nome: string } | null;
  usuarioPadrao: string;
}) {
  return (
    <div className="grid gap-3 md:grid-cols-2">
      <div>
        <label className="rotulo" htmlFor="nomeContato">Nome de quem procurou</label>
        <input id="nomeContato" name="nomeContato" required defaultValue={atendimento?.nomeContato ?? ""} className="campo" />
      </div>
      <div>
        <label className="rotulo" htmlFor="assunto">Assunto</label>
        <input id="assunto" name="assunto" required defaultValue={atendimento?.assunto ?? ""} placeholder="Ex.: rescisão indireta, inventário" className="campo" />
      </div>
      <div>
        <label className="rotulo" htmlFor="telefone">Telefone ou WhatsApp</label>
        <input id="telefone" name="telefone" type="tel" defaultValue={atendimento?.telefone ?? ""} className="campo" />
      </div>
      <div>
        <label className="rotulo" htmlFor="email">E-mail</label>
        <input id="email" name="email" type="email" defaultValue={atendimento?.email ?? ""} className="campo" />
      </div>
      <div>
        <label className="rotulo" htmlFor="origem">Como chegou</label>
        <select id="origem" name="origem" defaultValue={atendimento?.origem ?? ""} className="campo">
          <option value="">Não informado</option>
          {ORIGENS.map((o) => <option key={o}>{o}</option>)}
        </select>
      </div>
      <div>
        <label className="rotulo" htmlFor="data">Data do contato</label>
        <input id="data" name="data" type="datetime-local" defaultValue={paraCampoDataHora(atendimento?.data ?? new Date())} className="campo" />
      </div>
      <div>
        <label className="rotulo" htmlFor="usuarioId">Responsável</label>
        <select id="usuarioId" name="usuarioId" defaultValue={atendimento?.usuarioId ?? usuarioPadrao} className="campo">
          {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
        </select>
      </div>
      <div>
        <label className="rotulo" htmlFor="clienteId">Já é cliente? (opcional)</label>
        <CampoBusca
          id="clienteId"
          name="clienteId"
          tipo="clientes"
          vazio="Não, contato novo"
          placeholder="Nome ou CPF/CNPJ do cliente"
          inicial={cliente && { id: cliente.id, rotulo: cliente.nome }}
        />
      </div>
      <div className="md:col-span-2">
        <label className="rotulo" htmlFor="relato">Relato</label>
        <textarea id="relato" name="relato" rows={3} defaultValue={atendimento?.relato ?? ""} className="campo" />
      </div>
    </div>
  );
}
