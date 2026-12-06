"use client";

export function Imprimir() {
  return (
    <button type="button" onClick={() => window.print()} className="botao print:hidden">
      Imprimir ou salvar em PDF
    </button>
  );
}
