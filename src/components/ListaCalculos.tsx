import Link from "next/link";
import type { Prisma } from "@prisma/client";
import { db } from "@/lib/db";
import { formatarData, formatarDataHora, formatarMoeda } from "@/lib/formatos";
import { STATUS_CALCULO, totalizar } from "@/lib/calculo-honorarios";

/** Cálculos de honorários de uma pasta (cliente, processo ou consultivo), com o registro da aprovação. */
export async function ListaCalculos({ onde, novo }: { onde: Prisma.CalculoHonorariosWhereInput; novo?: string }) {
  const calculos = await db.calculoHonorarios.findMany({
    where: onde,
    orderBy: { criadoEm: "desc" },
    include: { itens: true, registradoPor: { select: { nome: true } } },
  });
  return (
    <section className="cartao space-y-2 text-sm">
      <div className="flex items-center justify-between">
        <h2 className="font-semibold">Cálculos de honorários</h2>
        {novo && <Link href={`/honorarios/novo?${novo}`} className="link">Novo cálculo</Link>}
      </div>
      <ul className="space-y-2">
        {calculos.map((c) => {
          const t = totalizar(c.itens, c.desconto);
          return (
            <li key={c.id}>
              <Link href={`/honorarios/${c.id}`} className="link">{c.titulo}</Link>
              <span className="text-slate-500"> · {STATUS_CALCULO[c.status]} · {formatarMoeda(t.total)}</span>
              {c.status === "APROVADO" && (
                <p className="text-xs text-green-800">
                  Aprovado em {formatarData(c.aprovadoEm)} por {c.aprovadoPor}{c.formaAprovacao ? ` (${c.formaAprovacao})` : ""} · registrado por{" "}
                  {c.registradoPor?.nome} em {formatarDataHora(c.registradoEm)}
                </p>
              )}
            </li>
          );
        })}
        {calculos.length === 0 && <li className="text-slate-500">Nenhum cálculo.</li>}
      </ul>
    </section>
  );
}
