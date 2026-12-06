import { trechos } from "@/lib/modelo-texto";
import { linhasPrevia } from "@/lib/modelos";

/** Prévia do documento na tela, com as mesmas marcações usadas no Word. Campos pendentes saem em vermelho. */
export function PreviaModelo({ texto }: { texto: string }) {
  const linhas = linhasPrevia(texto);
  if (!linhas.length) return <p className="text-sm text-slate-500">Sem texto.</p>;
  return (
    <div className="space-y-2 rounded-md border border-slate-200 bg-white p-4 text-sm leading-relaxed" data-previa>
      {linhas.map((l, i) => {
        const partes = trechos(l.texto, l.tipo !== "paragrafo" && l.tipo !== "centro");
        const conteudo = partes.map((t, j) => (
          <span
            key={j}
            className={`${t.negrito || t.pendente ? "font-semibold" : ""} ${t.sublinhado ? "underline" : ""} ${t.pendente ? "text-red-700" : ""}`}
          >
            {t.texto}
          </span>
        ));
        if (l.tipo === "titulo") return <p key={i} className="border-b border-marca-600 bg-marca-50 py-1 text-center">{conteudo}</p>;
        if (l.tipo === "subtitulo") return <p key={i}>{conteudo}</p>;
        if (l.tipo === "centro") return <p key={i} className="text-center">{conteudo}</p>;
        return <p key={i} className="text-justify">{conteudo}</p>;
      })}
    </div>
  );
}

/** Fundamentos do modelo, com link oficial e aviso de conferência. */
export function ReferenciasModelo({ referencias }: { referencias: { texto: string; url: string }[] }) {
  if (!referencias.length) return null;
  return (
    <div className="space-y-1 text-xs" data-referencias>
      <p className="font-semibold">Fundamentos citados no modelo</p>
      <ul className="space-y-1">
        {referencias.map((r) => (
          <li key={r.url + r.texto}>
            {r.texto}:{" "}
            <a href={r.url} target="_blank" rel="noreferrer" className="link break-all">{r.url}</a>
          </li>
        ))}
      </ul>
      <p className="font-bold uppercase text-red-700">Conferir informação no tribunal ou link</p>
    </div>
  );
}
