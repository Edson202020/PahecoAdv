import { db } from "@/lib/db";
import { formatarDataHora } from "@/lib/formatos";
import { FONTES_PUBLICACAO, HORARIOS_CONSULTA } from "@/lib/rotina-publicacoes";
import { consultarAgora } from "./acoes";

const COR: Record<string, string> = {
  OK: "bg-green-100 text-green-800",
  ERRO: "bg-red-100 text-red-800",
  DESLIGADA: "bg-slate-100 text-slate-600",
};

/** Horários, fontes e últimas consultas automáticas de publicações. */
export async function PainelConsultas() {
  const ultimas = await db.consultaPublicacao.findMany({ orderBy: { executadaEm: "desc" }, take: 8 });
  const ultimaDe = (fonte: string) => ultimas.find((c) => c.fonte === fonte);
  return (
    <details className="cartao text-sm" open={ultimas.some((c) => c.status === "ERRO")}>
      <summary className="cursor-pointer font-medium">
        Consultas automáticas: dias úteis às {HORARIOS_CONSULTA.join(", ")} (Brasília)
      </summary>
      <div className="mt-3 space-y-3">
        <ul className="grid gap-2 sm:grid-cols-2">
          {FONTES_PUBLICACAO.map((f) => {
            const u = f.automatica ? ultimaDe(f.id) : undefined;
            return (
              <li key={f.id} className="rounded border border-slate-200 p-2">
                <p className="font-medium">{f.nome}</p>
                {f.automatica ? (
                  u ? (
                    <p className="text-xs">
                      <span className={`rounded px-1.5 py-0.5 ${COR[u.status] ?? ""}`}>{u.status}</span>{" "}
                      {formatarDataHora(u.executadaEm)} · {u.novas} nova(s) de {u.recebidas}
                      {u.mensagem && <span className="block text-slate-500">{u.mensagem}</span>}
                    </p>
                  ) : (
                    <p className="text-xs text-slate-500">Ainda não consultada.</p>
                  )
                ) : (
                  <p className="text-xs text-amber-700">
                    {"nota" in f && f.nota}{" "}
                    {"link" in f && <a href={f.link} target="_blank" rel="noreferrer" className="link">Abrir portal</a>}
                  </p>
                )}
              </li>
            );
          })}
        </ul>
        {ultimas.length > 0 && (
          <div className="overflow-x-auto"><table className="tabela text-xs">
            <thead><tr><th>Quando</th><th>Horário</th><th>Fonte</th><th>Situação</th><th>Novas</th></tr></thead>
            <tbody>
              {ultimas.map((c) => (
                <tr key={c.id}>
                  <td>{formatarDataHora(c.executadaEm)}</td>
                  <td>{c.horario ?? "manual"}</td>
                  <td>{c.fonte}</td>
                  <td title={c.mensagem ?? ""}>{c.status}</td>
                  <td>{c.novas}</td>
                </tr>
              ))}
            </tbody>
          </table></div>
        )}
        <form action={consultarAgora}>
          <button className="botao-secundario">Consultar agora</button>
        </form>
      </div>
    </details>
  );
}
