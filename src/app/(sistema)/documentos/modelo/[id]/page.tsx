import Link from "next/link";
import { notFound } from "next/navigation";
import { db } from "@/lib/db";
import { exigirPagina } from "@/lib/auth";
import { CAMPOS_DISPONIVEIS } from "@/lib/modelo-texto";
import { referenciasDe } from "@/lib/modelos-padrao";
import { ReferenciasModelo } from "@/components/PreviaModelo";
import { BotaoConfirmar } from "@/components/BotaoConfirmar";
import { excluirModelo, importarModelo, salvarModelo } from "../../acoes";
import { EditorModelo } from "./EditorModelo";

export default async function EditarModelo({ params }: { params: Promise<{ id: string }> }) {
  await exigirPagina("processos:editar_proprios");
  const { id } = await params;
  const [modelo, cats] = await Promise.all([
    id === "novo" ? null : db.modeloDocumento.findUnique({ where: { id } }),
    db.modeloDocumento.findMany({ where: { categoria: { not: null } }, distinct: ["categoria"], select: { categoria: true } }),
  ]);
  if (id !== "novo" && !modelo) notFound();
  const categorias = [...new Set(["Procurações", "Declarações", "Contratos", "Recibos", ...cats.map((c) => c.categoria!)])];

  return (
    <div className="max-w-6xl space-y-4">
      <Link href="/documentos" className="link text-sm">Documentos</Link>
      <h1 className="text-2xl font-semibold">{modelo ? `Editar: ${modelo.nome}` : "Cadastrar modelo"}</h1>
      <div className="grid gap-4 xl:grid-cols-[1fr_18rem]">
        <EditorModelo modelo={modelo} salvar={salvarModelo.bind(null, modelo?.id ?? null)} importar={importarModelo} categorias={categorias} />
        <aside className="cartao h-fit space-y-3 text-xs">
          <div>
            <h2 className="mb-1 text-sm font-semibold">Formatação</h2>
            <p><code># Título</code> título com o padrão do timbrado</p>
            <p><code>## Cláusula</code> subtítulo em negrito</p>
            <p><code>**texto**</code> negrito · <code>__texto__</code> sublinhado</p>
            <p><code>&gt;&gt; texto</code> linha centralizada (data, assinatura)</p>
            <p>
              Campos próprios, como <code>{"{{honorarios.valor}}"}</code> ou <code>{"{{representante.nome}}"}</code>, são pedidos na hora de
              gerar o documento.
            </p>
          </div>
          <div>
            <h2 className="mb-1 text-sm font-semibold">Campos preenchidos pelo sistema</h2>
            <ul className="space-y-1">
              {Object.entries(CAMPOS_DISPONIVEIS).map(([campo, descricao]) => (
                <li key={campo}><code>{`{{${campo}}}`}</code><span className="block text-slate-500">{descricao}</span></li>
              ))}
            </ul>
          </div>
          {modelo && <ReferenciasModelo referencias={referenciasDe(modelo.nome)} />}
        </aside>
      </div>
      {modelo && (
        <form action={excluirModelo.bind(null, modelo.id)}>
          <BotaoConfirmar mensagem={`Excluir o modelo "${modelo.nome}"? Os documentos já gerados não são afetados.`} className="text-sm text-red-700 hover:underline">
            Excluir modelo
          </BotaoConfirmar>
        </form>
      )}
    </div>
  );
}
