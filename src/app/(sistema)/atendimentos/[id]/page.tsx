import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { usuarioAtual } from "@/lib/auth";
import { pode } from "@/lib/permissoes";
import { NOME_ETAPA } from "@/lib/atendimentos";
import { formatarDataHora } from "@/lib/formatos";
import { Formulario } from "@/components/Formulario";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { CamposAtendimento } from "../CamposAtendimento";
import { BotaoConfirmar } from "@/components/BotaoConfirmar";
import { converterEmCliente, editarAtendimento, excluirAtendimento, marcarPerdido, moverAtendimento } from "../acoes";

export default async function PaginaAtendimento({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const usuario = await usuarioAtual();
  const a = await db.atendimento.findUnique({
    where: { id },
    include: { usuario: { select: { nome: true } }, cliente: { select: { id: true, nome: true } } },
  });
  if (!a) notFound();
  const podeEditar = pode(usuario.perfil, "atendimentos:editar");
  const podeConverter = pode(usuario.perfil, "clientes:editar") && !a.cliente;
  const [usuarios, clientes] = podeEditar
    ? await Promise.all([
        db.usuario.findMany({ where: { ativo: true }, orderBy: { nome: "asc" }, select: { id: true, nome: true } }),
        db.cliente.findMany({ where: { ehCliente: true }, orderBy: { nome: "asc" }, select: { id: true, nome: true }, take: 1000 }),
      ])
    : [[], []];

  return (
    <div className="max-w-4xl space-y-4">
      <Link href="/atendimentos" className="link text-sm">← Voltar ao funil</Link>
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <h1 className="text-2xl font-semibold">{a.nomeContato}</h1>
          <p className="text-sm text-slate-500">{a.assunto} · {formatarDataHora(a.data)} · {a.usuario.nome}</p>
        </div>
        <span className="rounded bg-marca-50 px-2 py-1 text-sm font-medium text-marca-700">{NOME_ETAPA[a.etapa]}</span>
      </div>

      <section className="cartao text-sm">
        <dl className="grid grid-cols-[140px_1fr] gap-y-1">
          <dt className="text-slate-500">Telefone</dt><dd>{a.telefone || "não informado"}</dd>
          <dt className="text-slate-500">E-mail</dt><dd>{a.email || "não informado"}</dd>
          <dt className="text-slate-500">Como chegou</dt><dd>{a.origem || "não informado"}</dd>
          <dt className="text-slate-500">Cliente</dt>
          <dd>{a.cliente ? <Link href={`/clientes/${a.cliente.id}`} className="link">{a.cliente.nome}</Link> : "ainda não é cliente"}</dd>
          {a.motivoPerda && (<><dt className="text-slate-500">Motivo</dt><dd>{a.motivoPerda}</dd></>)}
        </dl>
        {a.relato && <p className="mt-3 whitespace-pre-line">{a.relato}</p>}
        {podeEditar && (
          <div className="mt-3 flex flex-wrap gap-2">
            {a.etapa !== "NOVO" && <form action={moverAtendimento.bind(null, a.id, -1)}><button className="botao-secundario">{a.etapa === "PERDIDO" ? "Reabrir" : "Voltar etapa"}</button></form>}
            {!["FECHADO", "PERDIDO"].includes(a.etapa) && <form action={moverAtendimento.bind(null, a.id, 1)}><button className="botao">Avançar etapa</button></form>}
          </div>
        )}
      </section>

      {podeConverter && (
        <section id="converter" className="cartao">
          <h2 className="font-semibold">Converter em cliente</h2>
          <p className="mb-3 text-sm text-slate-500">Abre a pasta do cliente e marca o atendimento como contrato fechado. Se o documento já estiver cadastrado, o atendimento é ligado ao cliente existente.</p>
          <Formulario acao={converterEmCliente.bind(null, a.id)}>
            <div className="grid gap-3 md:grid-cols-2">
              <div>
                <label className="rotulo" htmlFor="tipo">Tipo</label>
                <select id="tipo" name="tipo" className="campo"><option value="FISICA">Pessoa física</option><option value="JURIDICA">Pessoa jurídica</option></select>
              </div>
              <div>
                <label className="rotulo" htmlFor="nome">Nome ou razão social</label>
                <input id="nome" name="nome" required defaultValue={a.nomeContato ?? ""} className="campo" />
              </div>
              <div>
                <label className="rotulo" htmlFor="cpfCnpj">CPF ou CNPJ</label>
                <input id="cpfCnpj" name="cpfCnpj" required inputMode="numeric" className="campo" />
              </div>
              <div>
                <label className="rotulo" htmlFor="cTelefone">Telefone</label>
                <input id="cTelefone" name="telefone" defaultValue={a.telefone ?? ""} className="campo" />
              </div>
              <div>
                <label className="rotulo" htmlFor="cEmail">E-mail</label>
                <input id="cEmail" name="email" type="email" defaultValue={a.email ?? ""} className="campo" />
              </div>
              <div>
                <label className="rotulo" htmlFor="endereco">Endereço</label>
                <input id="endereco" name="endereco" className="campo" />
              </div>
            </div>
            <BotaoEnviar>Criar cliente</BotaoEnviar>
          </Formulario>
        </section>
      )}

      {podeEditar && (
        <>
          <section className="cartao">
            <h2 className="mb-3 font-semibold">Editar atendimento</h2>
            <Formulario acao={editarAtendimento.bind(null, a.id)}>
              <CamposAtendimento atendimento={a} usuarios={usuarios} clientes={clientes} usuarioPadrao={usuario.id} />
              <BotaoEnviar>Salvar</BotaoEnviar>
            </Formulario>
          </section>
          {a.etapa !== "PERDIDO" && a.etapa !== "FECHADO" && (
            <section className="cartao">
              <h2 className="mb-2 font-semibold">Não fechou</h2>
              <form action={marcarPerdido.bind(null, a.id)} className="flex flex-wrap gap-2">
                <input name="motivoPerda" placeholder="Motivo (honorários, desistência, sem viabilidade...)" className="campo max-w-md" />
                <button className="botao-secundario">Marcar como não fechado</button>
              </form>
            </section>
          )}
          <form action={excluirAtendimento.bind(null, a.id)}>
            <BotaoConfirmar mensagem="Excluir este atendimento? A ação não pode ser desfeita." className="text-sm text-red-700 underline">Excluir atendimento (cadastrado por engano)</BotaoConfirmar>
          </form>
        </>
      )}
    </div>
  );
}
