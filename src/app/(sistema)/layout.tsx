import { Menu, type GrupoMenu } from "@/components/Menu";
import { usuarioAtual } from "@/lib/auth";
import { NOMES_PERFIL, pode } from "@/lib/permissoes";
import { coresDoUsuario } from "@/lib/identidade-servidor";
import { cssTema } from "@/lib/identidade";

export default async function LayoutSistema({ children }: { children: React.ReactNode }) {
  const usuario = await usuarioAtual();
  const tem = (m: string) => usuario.modulos.includes(m);
  const se = <T,>(cond: boolean, x: T): T[] => (cond ? [x] : []);
  const financeiro = pode(usuario.perfil, "financeiro:ver");
  const socio = pode(usuario.perfil, "usuarios:gerenciar");
  const grupos: GrupoMenu[] = [
    {
      titulo: "",
      itens: [
        { href: "/", rotulo: "Painel", icone: "painel" },
        { href: "/agenda", rotulo: "Agenda e prazos", icone: "agenda" },
        ...se(tem("publicacoes"), { href: "/publicacoes", rotulo: "Publicações", icone: "publicacoes" as const }),
      ],
    },
    {
      titulo: "Jurídico",
      itens: [
        ...se(tem("processos"), { href: "/processos", rotulo: "Processos", icone: "processos" as const }),
        ...se(tem("consultivo"), { href: "/consultivo", rotulo: "Consultivo", icone: "consultivo" as const }),
        ...se(tem("agentes") && pode(usuario.perfil, "agentes:consultar"), { href: "/agentes", rotulo: "Agentes especialistas", icone: "agentes" as const }),
        ...se(tem("documentos"), { href: "/documentos", rotulo: "Documentos", icone: "documentos" as const }),
        ...se(tem("certidoes") && pode(usuario.perfil, "certidoes:solicitar"), { href: "/certidoes", rotulo: "Certidões", icone: "certidoes" as const }),
        ...se(tem("leiloes") && pode(usuario.perfil, "leiloes:gerenciar"), { href: "/leiloes", rotulo: "Leilões", icone: "leiloes" as const }),
      ],
    },
    {
      titulo: "Clientes",
      itens: [
        { href: "/clientes", rotulo: "Partes e clientes", icone: "clientes" },
        ...se(tem("atendimentos"), { href: "/atendimentos", rotulo: "Atendimentos", icone: "atendimentos" as const }),
        ...se(pode(usuario.perfil, "secretaria:usar"), { href: "/secretaria", rotulo: "Secretária IA (WhatsApp)", icone: "secretaria" as const }),
      ],
    },
    {
      titulo: "Gestão",
      itens: [
        ...se(financeiro && tem("honorarios"), { href: "/honorarios", rotulo: "Cálculo de honorários", icone: "honorarios" as const }),
        ...se(financeiro, { href: "/financeiro", rotulo: "Financeiro", icone: "financeiro" as const }),
        ...se(tem("relatorios"), { href: "/relatorios", rotulo: "Relatórios", icone: "relatorios" as const }),
      ],
    },
    {
      titulo: "Administração",
      itens: socio
        ? [
            { href: "/configuracoes", rotulo: "Configuração do escritório", icone: "configuracoes" },
            { href: "/usuarios", rotulo: "Usuários", icone: "usuarios" },
            { href: "/feriados", rotulo: "Feriados", icone: "feriados" },
          ]
        : [],
    },
  ].filter((g) => g.itens.length > 0) as GrupoMenu[];
  // Cores da identidade visual (do advogado ou, na falta, do escritório); valores já validados como #rrggbb
  const tema = cssTema(await coresDoUsuario(usuario.id));
  return (
    <div className="md:flex">
      {tema && <style data-tema>{tema}</style>}
      <Menu grupos={grupos} nome={usuario.nome} perfil={NOMES_PERFIL[usuario.perfil]} />
      <main className="min-w-0 flex-1 px-4 py-5 md:px-8 md:py-8">{children}</main>
    </div>
  );
}
