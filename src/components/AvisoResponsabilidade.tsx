import { TERMO_FONTES, TERMO_TEXTO, TERMO_TITULO } from "@/lib/modulos";
import { AVISO_CONFERIR } from "@/lib/agentes";

/** Alerta de responsabilidade exibido em todo cadastro de módulos, usuários e sistemas de IA, com aceite obrigatório. */
export function AvisoResponsabilidade({ aceito }: { aceito?: string | null }) {
  return (
    <div className="rounded border-l-4 border-amber-500 bg-amber-50 p-3 text-sm text-amber-900" role="note">
      <p className="font-semibold uppercase">Atenção: {TERMO_TITULO}</p>
      {TERMO_TEXTO.map((t, i) => <p key={i} className="mt-1">{t}</p>)}
      <ul className="mt-2 space-y-0.5 text-xs">
        {TERMO_FONTES.map((f) => (
          <li key={f.url}>
            {f.nome}: <a href={f.url} target="_blank" rel="noopener noreferrer" className="underline break-all">{f.url}</a>
          </li>
        ))}
      </ul>
      <p className="mt-1 text-xs font-bold uppercase" style={{ color: "#C00000" }}>{AVISO_CONFERIR}</p>
      <label className="mt-2 flex items-start gap-2 font-medium">
        <input type="checkbox" name="termo" value="1" required className="mt-1" />
        <span>Li e aceito: o risco e a responsabilidade por estas atribuições são do advogado e do escritório.</span>
      </label>
      {aceito && <p className="mt-1 text-xs text-amber-800">{aceito}</p>}
    </div>
  );
}
