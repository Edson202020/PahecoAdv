"use client";

/** Botão de envio que pede confirmação antes de uma ação que não se desfaz. */
export function BotaoConfirmar({ mensagem, children, className }: { mensagem: string; children: React.ReactNode; className?: string }) {
  return (
    <button
      type="submit"
      className={className}
      onClick={(e) => {
        if (!window.confirm(mensagem)) e.preventDefault();
      }}
    >
      {children}
    </button>
  );
}
