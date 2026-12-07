import { db } from "@/lib/db";
import { exigirPagina } from "@/lib/auth";
import { mascararCpfCnpj, paraCampoData } from "@/lib/formatos";
import { FormPedido, type DadosIniciais } from "../FormPedido";

export default async function NovoPedido({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  await exigirPagina("certidoes:solicitar");
  const { cliente: clienteId = "" } = await searchParams;
  const [clientes, c] = await Promise.all([
    db.cliente.findMany({ where: { ehCliente: true }, orderBy: { nome: "asc" }, select: { id: true, nome: true }, take: 1000 }),
    clienteId ? db.cliente.findUnique({ where: { id: clienteId } }) : null,
  ]);
  const inicial: DadosIniciais = {
    clienteId: c?.id ?? "",
    tipo: c?.tipo ?? "FISICA",
    nome: c?.nome ?? "",
    cpfCnpj: mascararCpfCnpj(c?.cpfCnpj),
    rg: c?.rg ?? "",
    nascimento: paraCampoData(c?.dataNascimento),
    mae: c?.nomeMae ?? "",
    pai: c?.nomePai ?? "",
    endereco: [c?.endereco, c?.cidade && `${c.cidade}/${c.uf ?? ""}`, c?.cep && `CEP ${c.cep}`].filter(Boolean).join(", "),
  };
  return (
    <div className="max-w-4xl space-y-4">
      <h1 className="text-2xl font-semibold">Novo pedido de certidões</h1>
      <form className="cartao flex flex-wrap items-end gap-2">
        <div className="min-w-64 flex-1">
          <label className="rotulo" htmlFor="cliente">Puxar dados de um cliente</label>
          <select id="cliente" name="cliente" defaultValue={clienteId} className="campo">
            <option value="">Preencher manualmente (terceiro)</option>
            {clientes.map((x) => <option key={x.id} value={x.id}>{x.nome}</option>)}
          </select>
        </div>
        <button className="botao-secundario">Carregar</button>
      </form>
      <FormPedido key={clienteId} inicial={inicial} />
    </div>
  );
}
