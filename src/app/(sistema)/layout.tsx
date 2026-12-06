import { Menu } from "@/components/Menu";
import { usuarioAtual } from "@/lib/auth";
import { NOMES_PERFIL, pode } from "@/lib/permissoes";

export default async function LayoutSistema({ children }: { children: React.ReactNode }) {
  const usuario = await usuarioAtual();
  const tem = (m: string) => usuario.modulos.includes(m);
  const itens = [
    { href: "/", rotulo: "Painel" },
    { href: "/agenda", rotulo: "Agenda e prazos" },
    ...(tem("publicacoes") ? [{ href: "/publicacoes", rotulo: "Publicações" }] : []),
    ...(pode(usuario.perfil, "secretaria:usar") ? [{ href: "/secretaria", rotulo: "Secretária IA (WhatsApp)" }] : []),
    ...(tem("processos") ? [{ href: "/processos", rotulo: "Processos" }] : []),
    ...(tem("consultivo") ? [{ href: "/consultivo", rotulo: "Consultivo" }] : []),
    ...(tem("agentes") && pode(usuario.perfil, "agentes:consultar") ? [{ href: "/agentes", rotulo: "Agentes especialistas" }] : []),
    { href: "/clientes", rotulo: "Partes e clientes" },
    ...(tem("atendimentos") ? [{ href: "/atendimentos", rotulo: "Atendimentos" }] : []),
    ...(tem("documentos") ? [{ href: "/documentos", rotulo: "Documentos" }] : []),
    ...(tem("certidoes") && pode(usuario.perfil, "certidoes:solicitar") ? [{ href: "/certidoes", rotulo: "Certidões" }] : []),
    ...(tem("leiloes") && pode(usuario.perfil, "leiloes:gerenciar") ? [{ href: "/leiloes", rotulo: "Leilões" }] : []),
    ...(pode(usuario.perfil, "financeiro:ver")
      ? [
          ...(tem("honorarios") ? [{ href: "/honorarios", rotulo: "Cálculo de honorários" }] : []),
          { href: "/financeiro", rotulo: "Financeiro" },
        ]
      : []),
    ...(tem("relatorios") ? [{ href: "/relatorios", rotulo: "Relatórios" }] : []),
    ...(pode(usuario.perfil, "usuarios:gerenciar")
      ? [
          { href: "/configuracoes", rotulo: "Configuração do escritório" },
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
