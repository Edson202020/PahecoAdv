import { redirect } from "next/navigation";
import { Formulario } from "@/components/Formulario";
import { BotaoEnviar } from "@/components/BotaoEnviar";
import { usuarioAtual } from "@/lib/auth";
import { pode } from "@/lib/permissoes";
import { listarAdvogados } from "@/lib/consultas";
import { db } from "@/lib/db";
import { CamposConsultivo } from "../CamposConsultivo";
import { criarConsultivo } from "../acoes";

export default async function NovoConsultivo({ searchParams }: { searchParams: Promise<{ cliente?: string }> }) {
  const usuario = await usuarioAtual();
  if (!pode(usuario.perfil, "processos:editar_proprios")) redirect("/consultivo");
  const { cliente = "" } = await searchParams;
  const [advogados, clientes] = await Promise.all([
    listarAdvogados(),
    db.cliente.findMany({ where: { ehCliente: true }, select: { id: true, nome: true }, orderBy: { nome: "asc" } }),
  ]);
  const permitidos = pode(usuario.perfil, "processos:editar_todos") ? advogados : advogados.filter((a) => a.id === usuario.id);

  return (
    <div className="max-w-3xl space-y-4">
      <h1 className="text-2xl font-semibold">Novo caso consultivo</h1>
      <p className="text-sm text-slate-600">
        O caso já nasce com as etapas do procedimento interno (conflito de interesses, contrato, revisão, entrega,
        faturamento e arquivamento). Etapas podem ser acrescentadas depois.
      </p>
      <Formulario acao={criarConsultivo} className="cartao space-y-4">
        <CamposConsultivo clientes={clientes} advogados={permitidos} clienteInicial={cliente} responsavelPadrao={usuario.id} />
        <BotaoEnviar>Abrir caso</BotaoEnviar>
      </Formulario>
    </div>
  );
}
