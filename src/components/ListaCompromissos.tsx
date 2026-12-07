import Link from "next/link";
import type { Compromisso, Consultivo, Processo, Usuario } from "@prisma/client";
import { formatarQuando } from "@/lib/formatos";
import { TIPOS_COMPROMISSO } from "@/lib/rotulos";
import { CORES_TIPO } from "./CalendarioAgenda";
import { cancelar, concluir, confirmar } from "@/app/(sistema)/agenda/acoes";

export type ItemAgenda = Compromisso & {
  processo: Pick<Processo, "id" | "titulo"> | null;
  consultivo?: Pick<Consultivo, "id" | "titulo"> | null;
  responsavel: Pick<Usuario, "nome">;
};

export function ListaCompromissos({
  itens,
  vazio,
  podeConfirmar,
  destaque,
  editor,
}: {
  itens: ItemAgenda[];
  vazio: string;
  podeConfirmar: boolean;
  destaque?: "atraso";
  /** Quem vê a lista: só o responsável (ou quem edita tudo) conclui ou cancela; sem isso, os botões aparecem para todos. */
  editor?: { id: string; todos: boolean };
}) {
  const podeAlterar = (c: ItemAgenda) => !editor || editor.todos || c.responsavelId === editor.id;
  if (itens.length === 0) return <p className="text-sm text-slate-500">{vazio}</p>;
  return (
    <ul className="divide-y divide-slate-100">
      {itens.map((c) => (
        <li key={c.id} className="flex flex-wrap items-start justify-between gap-2 py-2.5 text-sm">
          <div className="min-w-0">
            <p>
              <span className={`font-medium ${destaque === "atraso" ? "text-red-700" : "text-slate-700"}`}>{formatarQuando(c)}</span>{" "}
              <span className={`selo ${CORES_TIPO[c.tipo] ?? "selo-cinza"} mx-1 align-middle`}>{TIPOS_COMPROMISSO[c.tipo]}</span>{" "}
              <span className="font-medium text-slate-900">{c.titulo}</span>
            </p>
            <p className="text-xs text-slate-500">
              {c.processo && <Link href={`/processos/${c.processo.id}`} className="link">{c.processo.titulo}</Link>}
              {c.processo && " · "}
              {c.consultivo && <Link href={`/consultivo/${c.consultivo.id}`} className="link">Consultivo: {c.consultivo.titulo}</Link>}
              {c.consultivo && " · "}
              {c.responsavel.nome}
              {c.local && ` · ${c.local}`}
            </p>
            {c.consultivoId && (
              <span className="selo selo-cinza mr-1 mt-1">{c.compartilhadoCliente ? "Compartilhado com o cliente" : "Interno"}</span>
            )}
            {c.status !== "PENDENTE" && (
              <span className={`selo mr-1 mt-1 ${c.status === "CONCLUIDO" ? "selo-verde" : "selo-cinza"}`}>{c.status === "CONCLUIDO" ? "Concluído" : "Cancelado"}</span>
            )}
            {c.status === "PENDENTE" && c.tipo === "PRAZO" && !c.confirmado && (
              <span className="selo selo-ambar mt-1">Vencimento aguardando confirmação do advogado</span>
            )}
          </div>
          {c.status === "PENDENTE" && <div className="flex gap-1">
            {c.tipo === "PRAZO" && !c.confirmado && podeConfirmar && (
              <form action={confirmar.bind(null, c.id)}><button className="botao-secundario px-2 py-1 text-xs">Confirmar</button></form>
            )}
            {podeAlterar(c) && <>
              <form action={concluir.bind(null, c.id)}><button className="botao-secundario px-2 py-1 text-xs">Concluir</button></form>
              <form action={cancelar.bind(null, c.id)}><button className="botao-secundario px-2 py-1 text-xs">Cancelar</button></form>
            </>}
          </div>}
        </li>
      ))}
    </ul>
  );
}
