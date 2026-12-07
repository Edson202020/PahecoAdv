"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { signOut } from "next-auth/react";
import { useEffect, useState } from "react";
import { Icone, type NomeIcone } from "./Icone";

export interface ItemMenu {
  href: string;
  rotulo: string;
  icone: NomeIcone;
}
export interface GrupoMenu {
  titulo: string;
  itens: ItemMenu[];
}

export function Menu({ grupos, nome, perfil }: { grupos: GrupoMenu[]; nome: string; perfil: string }) {
  const caminho = usePathname();
  const [aberto, setAberto] = useState(false);
  // Fecha o menu do celular ao trocar de página
  useEffect(() => setAberto(false), [caminho]);
  const todos = grupos.flatMap((g) => g.itens);
  // O item ativo é o de endereço mais longo que combina com a página (ex.: /financeiro/faturas fica em Financeiro)
  const ativo = todos
    .filter((i) => (i.href === "/" ? caminho === "/" : caminho === i.href || caminho.startsWith(`${i.href}/`)))
    .sort((a, b) => b.href.length - a.href.length)[0]?.href;
  const iniciais = nome.split(" ").filter(Boolean).slice(0, 2).map((p) => p[0]).join("").toUpperCase();

  return (
    <>
      <header className="sticky top-0 z-30 flex items-center justify-between bg-marca-900 px-4 py-3 text-white shadow md:hidden print:hidden">
        <Link href="/" className="flex items-center gap-2 font-semibold">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon-192.png" alt="" width={28} height={28} className="rounded" />
          Pachecos Advogados
        </Link>
        <button onClick={() => setAberto(!aberto)} aria-label={aberto ? "Fechar menu" : "Abrir menu"} aria-expanded={aberto} className="rounded p-1 hover:bg-white/10">
          <Icone nome={aberto ? "fechar" : "menu"} className="h-6 w-6" />
        </button>
      </header>
      <nav
        aria-label="Menu principal"
        className={`${aberto ? "flex" : "hidden"} menu-lateral w-full shrink-0 flex-col bg-marca-900 text-white md:sticky md:top-0 md:flex md:h-screen md:w-64 print:hidden`}
      >
        <Link href="/" className="hidden items-center gap-3 border-b border-white/10 px-5 py-5 md:flex">
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img src="/icon-192.png" alt="" width={40} height={40} className="rounded-md" />
          <div>
            <p className="text-base font-semibold leading-tight">Pachecos Advogados</p>
            <p className="text-xs text-white/60">Gestão do escritório</p>
          </div>
        </Link>
        <div className="min-h-0 flex-1 overflow-y-auto px-3 py-3">
          {grupos.map((g) => (
            <div key={g.titulo} className="mb-3">
              {g.titulo && <p className="px-3 pb-1 pt-2 text-[11px] font-semibold uppercase tracking-wider text-white/45">{g.titulo}</p>}
              <ul className="space-y-0.5">
                {g.itens.map((item) => {
                  const atual = item.href === ativo;
                  return (
                    <li key={item.href}>
                      <Link
                        href={item.href}
                        aria-current={atual ? "page" : undefined}
                        className={`flex items-center gap-3 rounded-md px-3 py-2 text-sm transition-colors ${
                          atual ? "bg-marca-600 font-medium text-white shadow-sm" : "text-white/80 hover:bg-white/10 hover:text-white"
                        }`}
                      >
                        <Icone nome={item.icone} className="h-[18px] w-[18px] shrink-0 opacity-90" />
                        {item.rotulo}
                      </Link>
                    </li>
                  );
                })}
              </ul>
            </div>
          ))}
        </div>
        <div className="flex items-center gap-3 border-t border-white/10 px-4 py-3">
          <span className="flex h-9 w-9 shrink-0 items-center justify-center rounded-full bg-marca-600 text-sm font-semibold" aria-hidden>{iniciais}</span>
          <div className="min-w-0 flex-1">
            <p className="truncate text-sm font-medium">{nome}</p>
            <p className="truncate text-xs text-white/60">{perfil}</p>
          </div>
          <button onClick={() => signOut({ callbackUrl: "/login" })} title="Sair" aria-label="Sair" className="rounded p-1.5 text-white/70 hover:bg-white/10 hover:text-white">
            <Icone nome="sair" className="h-5 w-5" />
          </button>
        </div>
      </nav>
    </>
  );
}
