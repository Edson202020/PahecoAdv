"use client";

export function BotaoImprimir() {
  return <button onClick={() => window.print()} className="botao-secundario print:hidden">Imprimir ou salvar em PDF</button>;
}
