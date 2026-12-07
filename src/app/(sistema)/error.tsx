"use client";

import Link from "next/link";
import { useEffect } from "react";

/** Tela mostrada quando uma página do sistema falha ao abrir (falta de permissão ou erro inesperado). */
export default function ErroSistema({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  useEffect(() => {
    console.error(error);
  }, [error]);
  // Em produção o Next esconde a mensagem dos erros do servidor; a de permissão é a mais comum.
  const permissao = /permiss/i.test(error.message);
  return (
    <div className="mx-auto mt-10 max-w-lg">
      <div className="cartao space-y-3 border-amber-200 text-center">
        <p className="mx-auto flex h-12 w-12 items-center justify-center rounded-full bg-amber-100 text-2xl text-amber-700" aria-hidden>!</p>
        <h1 className="text-xl font-semibold">{permissao ? "Acesso não permitido" : "Não foi possível abrir esta tela"}</h1>
        <p className="text-sm text-slate-600">
          {permissao
            ? "Seu perfil não tem permissão para esta tela ou ação. Se precisar dela, peça ao sócio administrador."
            : "Pode ser falta de permissão do seu perfil para esta tela ou uma falha passageira. Tente de novo; se continuar, avise o administrador do sistema."}
        </p>
        {error.digest && <p className="text-xs text-slate-400">Código para o suporte: {error.digest}</p>}
        <div className="flex flex-wrap justify-center gap-2 pt-1">
          <button type="button" onClick={reset} className="botao-secundario">Tentar de novo</button>
          <Link href="/" className="botao">Voltar ao painel</Link>
        </div>
      </div>
    </div>
  );
}
