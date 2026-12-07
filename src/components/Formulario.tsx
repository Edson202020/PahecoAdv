"use client";

import { startTransition, useActionState, useRef } from "react";
import { MensagemErro } from "./Erro";

export type EstadoForm = { erro?: string; ok?: string };
type Acao = (estado: EstadoForm, dados: FormData) => Promise<EstadoForm>;

/** Formulário que mostra o erro devolvido pela ação do servidor. */
export function Formulario({
  acao,
  children,
  className = "space-y-4",
  limparAoSalvar = false,
  id,
}: {
  acao: Acao;
  children: React.ReactNode;
  className?: string;
  limparAoSalvar?: boolean;
  id?: string;
}) {
  const ref = useRef<HTMLFormElement>(null);
  const [estado, executar, pendente] = useActionState(async (anterior: EstadoForm, dados: FormData) => {
    const r = await acao(anterior, dados);
    if (!r.erro && limparAoSalvar) ref.current?.reset();
    return r;
  }, {});

  // Envio por onSubmit: o React só limpa os campos de forms com `action`,
  // assim o que foi digitado não se perde quando a validação falha.
  function enviar(evento: React.FormEvent<HTMLFormElement>) {
    evento.preventDefault();
    const dados = new FormData(evento.currentTarget);
    startTransition(() => executar(dados));
  }

  return (
    <form ref={ref} id={id} onSubmit={enviar} className={className} aria-busy={pendente}>
      <MensagemErro mensagem={estado.erro} />
      {estado.ok && <p className="text-sm text-green-700" role="status">{estado.ok}</p>}
      <fieldset disabled={pendente} className="contents">{children}</fieldset>
    </form>
  );
}
