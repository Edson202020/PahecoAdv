import Link from "next/link";
import { usuarioAtual } from "@/lib/auth";
import { moduloPorId } from "@/lib/modulos";

/** Layout de um módulo opcional: se não estiver habilitado para o usuário, mostra o aviso no lugar da página. */
export async function ExigirModulo({ modulo, children }: { modulo: string; children: React.ReactNode }) {
  const usuario = await usuarioAtual();
  if (usuario.modulos.includes(modulo)) return <>{children}</>;
  return (
    <div className="cartao max-w-xl space-y-2">
      <h1 className="text-lg font-semibold">Módulo não habilitado</h1>
      <p className="text-sm text-slate-600">
        O módulo <strong>{moduloPorId(modulo)?.nome ?? modulo}</strong> não está habilitado para o seu usuário. Peça ao sócio para
        incluí-lo em Usuários ou na Configuração do escritório.
      </p>
      <Link href="/" className="link text-sm">Voltar ao painel</Link>
    </div>
  );
}
