import type { Leilao } from "@prisma/client";
import { paraCampoDataHora } from "@/lib/formatos";
import { STATUS_LEILAO, TIPOS_IMOVEL } from "./rotulos";
import { Simulador } from "./Simulador";

type Opcao = { id: string; nome: string };
const num = (v: { toString(): string } | number | null | undefined) =>
  v == null ? "" : Number(v.toString()).toLocaleString("pt-BR", { maximumFractionDigits: 3 });

export function CamposLeilao({
  leilao,
  usuarios,
  clientes,
  processos,
  usuarioPadrao,
}: {
  leilao?: Leilao;
  usuarios: Opcao[];
  clientes: Opcao[];
  processos: Opcao[];
  usuarioPadrao: string;
}) {
  const t = (id: keyof Leilao, rotulo: string, extra = "", tipo = "text") => (
    <div className={extra}>
      <label className="rotulo" htmlFor={id}>{rotulo}</label>
      <input id={id} name={id} type={tipo} defaultValue={(leilao?.[id] as string | null) ?? ""} className="campo" />
    </div>
  );
  const n = (id: keyof Leilao, rotulo: string, extra = "") => (
    <div className={extra}>
      <label className="rotulo" htmlFor={id}>{rotulo}</label>
      <input id={id} name={id} inputMode="decimal" defaultValue={num(leilao?.[id] as never)} className="campo" />
    </div>
  );
  const secao = (titulo: string, filhos: React.ReactNode) => (
    <fieldset className="rounded-lg border border-slate-200 p-4">
      <legend className="px-1 text-sm font-semibold">{titulo}</legend>
      <div className="grid gap-3 md:grid-cols-3">{filhos}</div>
    </fieldset>
  );

  return (
    <div className="space-y-4">
      {secao("Identificação", <>
        {t("titulo", "Nome do leilão", "md:col-span-2")}
        <div>
          <label className="rotulo" htmlFor="status">Situação</label>
          <select id="status" name="status" defaultValue={leilao?.status ?? "EM_ANALISE"} className="campo">
            {Object.entries(STATUS_LEILAO).map(([k, v]) => <option key={k} value={k}>{v}</option>)}
          </select>
        </div>
        <label className="flex items-center gap-2 text-sm md:col-span-3">
          <input type="checkbox" name="direitos" defaultChecked={leilao?.direitos} /> Leilão de <b>direitos</b> sobre o imóvel (não da propriedade plena)
        </label>
        <div>
          <label className="rotulo" htmlFor="responsavelId">Responsável</label>
          <select id="responsavelId" name="responsavelId" defaultValue={leilao?.responsavelId ?? usuarioPadrao} className="campo">
            {usuarios.map((u) => <option key={u.id} value={u.id}>{u.nome}</option>)}
          </select>
        </div>
        <div>
          <label className="rotulo" htmlFor="clienteId">Cliente arrematante (opcional)</label>
          <select id="clienteId" name="clienteId" defaultValue={leilao?.clienteId ?? ""} className="campo">
            <option value="">Nenhum</option>
            {clientes.map((c) => <option key={c.id} value={c.id}>{c.nome}</option>)}
          </select>
        </div>
        <div>
          <label className="rotulo" htmlFor="processoId">Processo de origem (opcional)</label>
          <select id="processoId" name="processoId" defaultValue={leilao?.processoId ?? ""} className="campo">
            <option value="">Nenhum</option>
            {processos.map((p) => <option key={p.id} value={p.id}>{p.nome}</option>)}
          </select>
        </div>
      </>)}

      {secao("Leiloeiro", <>
        {t("leiloeiro", "Nome do leiloeiro")}
        {t("leiloeiroMatricula", "Matrícula na Junta Comercial")}
        {t("site", "Site do leilão", "", "url")}
        {t("leiloeiroTelefone", "Telefone")}
        {t("leiloeiroEmail", "E-mail", "", "email")}
        {t("loginArrematante", "Login do arrematante no site")}
        <p className="text-xs text-slate-500 md:col-span-3">A senha do site não é guardada no sistema. Use o cofre de senhas do escritório.</p>
      </>)}

      {secao("Imóvel e ocupação", <>
        <div>
          <label className="rotulo" htmlFor="tipoImovel">Tipo</label>
          <select id="tipoImovel" name="tipoImovel" defaultValue={leilao?.tipoImovel ?? "Apartamento"} className="campo">
            {TIPOS_IMOVEL.map((x) => <option key={x}>{x}</option>)}
          </select>
        </div>
        {t("matricula", "Matrícula")}
        {t("cartorio", "Cartório de Registro de Imóveis")}
        {n("area", "Área (m²)")}
        {t("descricao", "Descrição", "md:col-span-2")}
        {t("endereco", "Endereço", "md:col-span-2")}
        {t("cep", "CEP")}
        {t("cidade", "Cidade")}
        {t("uf", "UF")}
        <div>
          <label className="rotulo" htmlFor="ocupacao">Imóvel ocupado?</label>
          <select id="ocupacao" name="ocupacao" defaultValue={leilao?.ocupacao ?? ""} className="campo">
            <option value="">Não informado</option>
            <option value="SIM">Sim</option>
            <option value="NAO">Não</option>
          </select>
        </div>
        {t("ocupante", "Ocupante")}
        {t("condicaoOcupante", "Condição do ocupante (executado, inquilino...)")}
      </>)}

      {secao("Datas e valores do edital", <>
        {n("valorAvaliacao", "Valor de avaliação (R$)")}
        {t("pagamento", "Prazo e forma de pagamento", "md:col-span-2")}
        <div>
          <label className="rotulo" htmlFor="data1">1º leilão</label>
          <input id="data1" name="data1" type="datetime-local" defaultValue={paraCampoDataHora(leilao?.data1)} className="campo" />
        </div>
        {n("minimo1", "Lance mínimo do 1º (R$)")}
        <div />
        <div>
          <label className="rotulo" htmlFor="data2">2º leilão</label>
          <input id="data2" name="data2" type="datetime-local" defaultValue={paraCampoDataHora(leilao?.data2)} className="campo" />
        </div>
        {n("minimo2", "Lance mínimo do 2º (R$)")}
        <div />
        <div className="md:col-span-3">
          <label className="rotulo" htmlFor="observacoes">Pontos do edital (débitos, ônus, desocupação, regras de pagamento)</label>
          <textarea id="observacoes" name="observacoes" rows={4} defaultValue={leilao?.observacoes ?? ""} className="campo" />
        </div>
      </>)}

      <fieldset className="rounded-lg border border-slate-200 p-4">
        <legend className="px-1 text-sm font-semibold">Simulação de resultado</legend>
        <Simulador
          ocupado={leilao?.ocupacao === "SIM"}
          inicial={{
            lance: num(leilao?.lance),
            comissaoPct: num(leilao?.comissaoPct ?? 5),
            itbiPct: num(leilao?.itbiPct ?? 3),
            registroPct: num(leilao?.registroPct ?? 1),
            imissaoPct: num(leilao?.imissaoPct ?? 0),
            manutencaoMensal: num(leilao?.manutencaoMensal ?? 0),
            manutencaoMeses: String(leilao?.manutencaoMeses ?? 6),
            vendaPrevista: num(leilao?.vendaPrevista),
            despesaVendaPct: num(leilao?.despesaVendaPct ?? 0),
            irPct: num(leilao?.irPct ?? 15),
            irModo: (leilao?.irModo as "PF" | "MANUAL" | "NENHUM") ?? "PF",
          }}
        />
      </fieldset>
    </div>
  );
}
