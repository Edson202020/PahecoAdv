import { db } from "@/lib/db";
import { exigir } from "@/lib/auth";
import { mascararCpfCnpj, paraCampoData } from "@/lib/formatos";
import { FormPedido, type DadosIniciais } from "../FormPedido";
import { CampoBusca } from "@/components/CampoBusca";

export default async function NovoPedido({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  await exigir("certidoes:solicitar");
  const { cliente: clienteId = "" } = await searchParams;
  const c = clienteId ? await db.cliente.findUnique({ where: { id: clienteId } }) : null;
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
          <CampoBusca
            id="cliente"
            name="cliente"
            tipo="clientes"
            vazio="Preencher manualmente (terceiro)"
            placeholder="Nome ou CPF/CNPJ do cliente"
            inicial={c && { id: c.id, rotulo: c.nome }}
          />
        </div>
        <button className="botao-secundario">Carregar</button>
      </form>
      <FormPedido key={clienteId} inicial={inicial} />
    </div>
  );
}
