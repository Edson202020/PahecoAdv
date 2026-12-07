/** Atalhos para as seções de uma tela longa (fica no topo ao rolar). */
export function IndiceSecoes({ itens }: { itens: { id: string; rotulo: string }[] }) {
  return (
    <nav aria-label="Seções da página" className="sticky top-14 z-20 -mx-1 overflow-x-auto md:top-0 print:hidden" data-indice>
      <ul className="flex w-max gap-1 rounded-lg border border-slate-200 bg-white/95 p-1 text-sm shadow-sm backdrop-blur">
        {itens.map((i) => (
          <li key={i.id}>
            <a href={`#${i.id}`} className="block whitespace-nowrap rounded-md px-3 py-1.5 text-slate-600 hover:bg-marca-50 hover:text-marca-700">
              {i.rotulo}
            </a>
          </li>
        ))}
      </ul>
    </nav>
  );
}
