// Ícones de traço simples (24x24), desenhados para o menu, os indicadores e os cabeçalhos.
const CAMINHOS = {
  painel: "M3 12l9-9 9 9 M5 10v10h5v-6h4v6h5V10",
  agenda: "M4 5h16v16H4z M4 10h16 M9 3v4 M15 3v4",
  publicacoes: "M4 4h16v12H5.5L4 18z M8 9h8 M8 12h5",
  secretaria: "M21 12a8 8 0 0 1-11.8 7L4 20l1-4.5A8 8 0 1 1 21 12z",
  processos: "M12 3v18 M5 21h14 M3 7h18 M6 7l-3 7a3 3 0 0 0 6 0z M18 7l-3 7a3 3 0 0 0 6 0z",
  consultivo: "M4 7h16v13H4z M9 7V4h6v3 M4 12h16",
  agentes: "M12 3l1.8 4.7L18.5 9l-4.7 1.8L12 15.5l-1.8-4.7L5.5 9l4.7-1.3z M18 15l.9 2.1L21 18l-2.1.9L18 21l-.9-2.1L15 18l2.1-.9z",
  clientes: "M9 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M2 21a7 7 0 0 1 14 0 M16 3.5a4 4 0 0 1 0 7.5 M22 21a7 7 0 0 0-5-6.7",
  atendimentos: "M4 4h5v16H4z M10 4h5v10h-5z M16 4h4v6h-4z",
  documentos: "M6 3h9l4 4v14H6z M14 3v5h5 M9 13h7 M9 17h7",
  certidoes: "M6 3h12v18l-3-2-3 2-3-2-3 2z M9 8h6 M9 12h6",
  leiloes: "M14 4l6 6 M11 7l6 6 M12.5 5.5l-6 6 M4 21l7-7 M3 21h8",
  honorarios: "M5 3h14v18l-2.5-1.5L14 21l-2-1.5L10 21l-2.5-1.5L5 21z M9 8h6 M9 12h6 M9 16h3",
  financeiro: "M12 3v18 M17 7.5C17 5.6 14.8 4.5 12 4.5S7 5.6 7 7.5 9 10.5 12 12s5 2.5 5 4.5-2.2 3-5 3-5-1.1-5-3",
  relatorios: "M4 20V10 M10 20V4 M16 20v-7 M22 20H2",
  configuracoes: "M12 15a3 3 0 1 0 0-6 3 3 0 0 0 0 6z M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z",
  usuarios: "M12 11a4 4 0 1 0 0-8 4 4 0 0 0 0 8z M4 21a8 8 0 0 1 16 0",
  feriados: "M4 5h16v16H4z M4 10h16 M9 3v4 M15 3v4 M12 13l1 2 2 .3-1.5 1.4.4 2.3-1.9-1-1.9 1 .4-2.3L9 15.3l2-.3z",
  alerta: "M12 3l10 18H2z M12 10v5 M12 18v.5",
  relogio: "M12 21a9 9 0 1 0 0-18 9 9 0 0 0 0 18z M12 7v5l3 2",
  check: "M5 12l5 5 9-11",
  mais: "M12 5v14 M5 12h14",
  seta: "M5 12h14 M13 6l6 6-6 6",
  sair: "M15 4h4v16h-4 M10 8l-4 4 4 4 M6 12h10",
  menu: "M4 6h16 M4 12h16 M4 18h16",
  fechar: "M6 6l12 12 M18 6L6 18",
} as const;

export type NomeIcone = keyof typeof CAMINHOS;

export function Icone({ nome, className = "h-5 w-5" }: { nome: NomeIcone; className?: string }) {
  return (
    <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth={1.8} strokeLinecap="round" strokeLinejoin="round" className={className} aria-hidden>
      {CAMINHOS[nome].split(" M").map((d, i) => <path key={i} d={i ? `M${d}` : d} />)}
    </svg>
  );
}
