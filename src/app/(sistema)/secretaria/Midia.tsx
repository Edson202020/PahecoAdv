import { AVISO_DEGRAVACAO } from "@/lib/whatsapp-midia";
import { degravarNovamente } from "./acoes";

type M = {
  id: string;
  tipo: string;
  midiaId: string | null;
  midiaTipo: string | null;
  temArquivo: boolean;
  transcricao: string | null;
  transcricaoStatus: string | null;
  transcricaoErro: string | null;
};

/** Arquivo recebido (com player para áudio) e degravação. */
export function Midia({ m, podeRefazer = true }: { m: M; podeRefazer?: boolean }) {
  if (!m.midiaId) return null;
  const url = `/secretaria/midia/${m.id}`;
  const audio = m.tipo === "audio";
  return (
    <div className="space-y-2">
      {m.temArquivo ? (
        audio ? (
          <audio controls preload="none" src={url} className="w-full max-w-md" />
        ) : m.midiaTipo?.startsWith("image/") ? (
          // eslint-disable-next-line @next/next/no-img-element -- arquivo privado, servido após login
          <a href={url} target="_blank" rel="noreferrer"><img src={url} alt="Imagem recebida pelo WhatsApp" className="max-h-48 rounded border" /></a>
        ) : (
          <a href={url} target="_blank" rel="noreferrer" className="link text-xs">Abrir arquivo recebido</a>
        )
      ) : (
        <p className="text-xs text-slate-500">Arquivo ainda não baixado.</p>
      )}
      {audio && (
        <div className="rounded border border-slate-200 p-2">
          <p className="text-xs font-semibold text-slate-600">Degravação do áudio</p>
          {m.transcricaoStatus === "OK" && m.transcricao ? (
            <>
              <p className="whitespace-pre-wrap">{m.transcricao}</p>
              <p className="mt-1 text-xs text-amber-700">{AVISO_DEGRAVACAO}</p>
            </>
          ) : m.transcricaoStatus === "PENDENTE" ? (
            <p className="text-xs text-slate-500">Em andamento. Atualize a página em alguns segundos.</p>
          ) : (
            <p className="text-xs text-red-700">{m.transcricaoErro ?? "Áudio ainda não degravado."}</p>
          )}
          {podeRefazer && m.transcricaoStatus !== "PENDENTE" && (
            <form action={degravarNovamente.bind(null, m.id)} className="mt-1">
              <button className="botao-secundario px-2 py-1 text-xs">{m.transcricaoStatus === "OK" ? "Degravar novamente" : "Degravar agora"}</button>
            </form>
          )}
        </div>
      )}
    </div>
  );
}
