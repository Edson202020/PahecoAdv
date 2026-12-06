import Link from "next/link";
import { db } from "@/lib/db";
import { usuarioAtual } from "@/lib/auth";
import { pode } from "@/lib/permissoes";
import { MODELOS_PADRAO, referenciasDe } from "@/lib/modelos-padrao";
import { EXEMPLO_CAMPOS, camposDoTexto, camposLivres, rotuloCampo } from "@/lib/modelos";
import { instalarModelosPadrao } from "./acoes";
import { GerarDocumento } from "./GerarDocumento";

export default async function PaginaDocumentos({
  searchParams,
}: {
  searchParams: Promise<{ cliente?: string; processo?: string; consultivo?: string; modelo?: string }>;
}) {
  const usuario = await usuarioAtual();
  const { cliente = "", processo = "", consultivo = "", modelo = "" } = await searchParams;
  const [modelos, clientes, processos, consultivos] = await Promise.all([
    db.modeloDocumento.findMany({ orderBy: [{ categoria: "asc" }, { nome: "asc" }] }),
    db.cliente.findMany({ where: { ehCliente: true }, select: { id: true, nome: true }, orderBy: { nome: "asc" } }),
    db.processo.findMany({
      where: { status: { in: ["ATIVO", "SUSPENSO"] } },
      select: { id: true, titulo: true, clientes: { where: { ehCliente: true }, select: { clienteId: true } } },
      orderBy: { titulo: "asc" },
    }),
    db.consultivo.findMany({
      where: { status: { notIn: ["CANCELADO"] } },
      select: { id: true, titulo: true, clienteId: true },
      orderBy: { titulo: "asc" },
    }),
  ]);
  const podeEditar = pode(usuario.perfil, "processos:editar_proprios");
  const nomes = new Set(modelos.map((m) => m.nome));
  const faltando = MODELOS_PADRAO.filter((m) => !nomes.has(m.nome));
  const categorias = [...new Set(modelos.map((m) => m.categoria ?? "Outros"))];

  return (
    <div className="max-w-5xl space-y-6">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-2xl font-semibold">Documentos</h1>
        {podeEditar && <Link href="/documentos/modelo/novo" className="botao">Cadastrar modelo</Link>}
      </div>

      <GerarDocumento
        key={`${modelo}|${cliente}|${processo}|${consultivo}`}
        modelos={modelos.map((m) => {
          const campos = camposDoTexto(m.conteudo);
          return {
            id: m.id,
            nome: m.nome,
            categoria: m.categoria,
            descricao: m.descricao,
            conteudo: m.conteudo,
            livres: camposLivres(m.conteudo).map((c) => ({ campo: c, rotulo: rotuloCampo(c), exemplo: EXEMPLO_CAMPOS[c] })),
            usaProcesso: campos.some((c) => c.startsWith("processo.")),
            usaCaso: campos.some((c) => c.startsWith("caso.")),
            referencias: referenciasDe(m.nome),
          };
        })}
        clientes={clientes}
        processos={processos.map((p) => ({ id: p.id, titulo: p.titulo, clientes: p.clientes.map((c) => c.clienteId) }))}
        consultivos={consultivos}
        clienteInicial={cliente}
        processoInicial={processo}
        consultivoInicial={consultivo}
        modeloInicial={modelo}
      />

      <section className="cartao space-y-4" data-modelos>
        <div className="flex flex-wrap items-center justify-between gap-2">
          <h2 className="font-semibold">Modelos cadastrados ({modelos.length})</h2>
          {podeEditar && <Link href="/documentos/modelo/novo" className="link text-sm">Cadastrar modelo ou buscar na pasta ou nuvem</Link>}
        </div>
        {podeEditar && faltando.length > 0 && (
          <form action={instalarModelosPadrao} className="rounded-md bg-marca-50 p-3 text-sm" data-instalar>
            <p className="mb-2">
              {modelos.length === 0 ? "Nenhum modelo cadastrado." : "Há modelos padrão ainda não instalados:"}{" "}
              {faltando.map((m) => m.nome).join("; ")}.
            </p>
            <button className="botao">Instalar modelos padrão ({faltando.length})</button>
            <p className="mt-1 text-xs text-slate-500">Os modelos que você já tem, inclusive os editados, não são alterados.</p>
          </form>
        )}
        {modelos.length === 0 && !podeEditar && <p className="text-sm text-slate-500">Nenhum modelo cadastrado.</p>}
        {categorias.map((cat) => (
          <div key={cat}>
            <h3 className="mb-1 text-sm font-semibold text-slate-600">{cat}</h3>
            <ul className="divide-y divide-slate-100 text-sm">
              {modelos.filter((m) => (m.categoria ?? "Outros") === cat).map((m) => (
                <li key={m.id} className="flex flex-wrap items-center justify-between gap-2 py-2">
                  <div className="min-w-0">
                    <p className="font-medium">{m.nome}</p>
                    {m.descricao && <p className="text-xs text-slate-500">{m.descricao}</p>}
                  </div>
                  <div className="flex gap-3 text-sm">
                    <Link href={`/documentos?modelo=${m.id}`} className="link">Usar</Link>
                    <a href={`/documentos/gerar?modelo=${m.id}&exemplo=1`} className="link">Exemplo em Word</a>
                    {podeEditar && <Link href={`/documentos/modelo/${m.id}`} className="link">Editar</Link>}
                  </div>
                </li>
              ))}
            </ul>
          </div>
        ))}
      </section>
    </div>
  );
}
