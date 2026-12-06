import { Menu } from "@/components/Menu";
import { usuarioAtual } from "@/lib/auth";
import { NOMES_PERFIL, pode } from "@/lib/permissoes";

export default async function LayoutSistema({ children }: { children: React.ReactNode }) {
  const usuario = await usuarioAtual();
  const itens = [
    { href: "/", rotulo: "Painel" },
    { href: "/agenda", rotulo: "Agenda e prazos" },
    { href: "/publicacoes", rotulo: "Publicações" },
    ...(pode(usuario.perfil, "secretaria:usar") ? [{ href: "/secretaria", rotulo: "Secretária (WhatsApp)" }] : []),
    { href: "/processos", rotulo: "Processos" },
    { href: "/consultivo", rotulo: "Consultivo" },
    ...(pode(usuario.perfil, "agentes:consultar") ? [{ href: "/agentes", rotulo: "Agentes especialistas" }] : []),
    { href: "/clientes", rotulo: "Clientes" },
    { href: "/atendimentos", rotulo: "Atendimentos" },
    { href: "/documentos", rotulo: "Documentos" },
    ...(pode(usuario.perfil, "certidoes:solicitar") ? [{ href: "/certidoes", rotulo: "Certidões" }] : []),
    ...(pode(usuario.perfil, "leiloes:gerenciar") ? [{ href: "/leiloes", rotulo: "Leilões" }] : []),
    ...(pode(usuario.perfil, "financeiro:ver")
      ? [
          { href: "/honorarios", rotulo: "Cálculo de honorários" },
          { href: "/financeiro", rotulo: "Financeiro" },
        ]
      : []),
    { href: "/relatorios", rotulo: "Relatórios" },
    ...(pode(usuario.perfil, "usuarios:gerenciar")
      ? [
          { href: "/usuarios", rotulo: "Usuários" },
          { href: "/feriados", rotulo: "Feriados" },
        ]
      : []),
  ];
  return (
    <div className="md:flex">
      <Menu itens={itens} nome={usuario.nome} perfil={NOMES_PERFIL[usuario.perfil]} />
      <main className="min-w-0 flex-1 p-4 md:p-8">{children}</main>
    </div>
  );
}
