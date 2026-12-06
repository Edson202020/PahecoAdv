import { Fragment } from "react";
import { AVISO_CONFERIR } from "@/lib/agentes";

// Mostra o texto dos agentes (markdown simples) sem HTML cru: títulos, listas, negrito e links.
// A frase de conferência aparece sempre em vermelho, negrito e caixa alta.

const RE_INLINE = /(\*\*[^*]+\*\*|https?:\/\/[^\s)<>\]]+)/g;

function inline(texto: string) {
  return texto.split(RE_INLINE).map((parte, i) => {
    if (parte.startsWith("**") && parte.endsWith("**") && parte.length > 4) return <strong key={i}>{parte.slice(2, -2)}</strong>;
    if (/^https?:\/\//.test(parte)) {
      const url = parte.replace(/[.,;:]+$/, "");
      const resto = parte.slice(url.length);
      return (
        <Fragment key={i}>
          <a href={url} target="_blank" rel="noopener noreferrer" className="link break-all">{url}</a>
          {resto}
        </Fragment>
      );
    }
    return <Fragment key={i}>{parte}</Fragment>;
  });
}

function linhaComAviso(texto: string) {
  const partes = texto.split(new RegExp(AVISO_CONFERIR, "i"));
  if (partes.length === 1) return inline(texto);
  return partes.flatMap((p, i) => [
    <Fragment key={`t${i}`}>{inline(p.replace(/\*+$/, "").replace(/^\*+/, ""))}</Fragment>,
    i < partes.length - 1 ? <strong key={`a${i}`} className="font-bold uppercase text-red-600">{AVISO_CONFERIR}</strong> : null,
  ]);
}

export function TextoIA({ texto }: { texto: string }) {
  const blocos: React.ReactNode[] = [];
  let lista: string[] = [];
  const fecharLista = () => {
    if (lista.length) {
      blocos.push(
        <ul key={`l${blocos.length}`} className="ml-5 list-disc space-y-1">
          {lista.map((l, i) => <li key={i}>{linhaComAviso(l)}</li>)}
        </ul>,
      );
      lista = [];
    }
  };
  for (const bruta of texto.replace(/\r/g, "").split("\n")) {
    const l = bruta.trim();
    const item = /^(?:[-*•]|\d+[.)])\s+(.*)$/.exec(l);
    if (item) { lista.push(item[1]); continue; }
    fecharLista();
    if (!l) continue;
    const titulo = /^(#{1,4})\s+(.*)$/.exec(l);
    if (titulo) {
      blocos.push(<h4 key={blocos.length} className={`${titulo[1].length <= 2 ? "text-base" : "text-sm"} mt-3 font-semibold text-slate-800`}>{inline(titulo[2])}</h4>);
    } else {
      blocos.push(<p key={blocos.length}>{linhaComAviso(l)}</p>);
    }
  }
  fecharLista();
  return <div className="space-y-2 text-sm leading-relaxed text-slate-700">{blocos}</div>;
}
