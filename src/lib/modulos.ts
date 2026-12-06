// Módulos do sistema. Os principais valem para todo usuário e não podem ser retirados.
// Publicações entra automaticamente junto com Processos (e quando um processo é cadastrado).

export type Modulo = { id: string; nome: string; rota: string; principal?: boolean; automaticoCom?: string; descricao: string };

export const MODULOS: Modulo[] = [
  { id: "clientes", nome: "Partes e clientes", rota: "/clientes", principal: true, descricao: "Cadastro de clientes e partes." },
  { id: "agenda", nome: "Agenda e prazos", rota: "/agenda", principal: true, descricao: "Prazos, audiências, reuniões e tarefas." },
  { id: "financeiro", nome: "Financeiro", rota: "/financeiro", principal: true, descricao: "Lançamentos, faturas e honorários." },
  { id: "secretaria", nome: "Secretária IA (WhatsApp)", rota: "/secretaria", principal: true, descricao: "Mensagens e áudios dos clientes." },
  { id: "processos", nome: "Processos", rota: "/processos", descricao: "Processos judiciais e administrativos." },
  { id: "publicacoes", nome: "Publicações", rota: "/publicacoes", automaticoCom: "processos", descricao: "Incluído automaticamente com Processos." },
  { id: "consultivo", nome: "Consultivo", rota: "/consultivo", descricao: "Casos e demandas sem processo." },
  { id: "atendimentos", nome: "Atendimentos (CRM)", rota: "/atendimentos", descricao: "Funil do primeiro contato ao contrato." },
  { id: "documentos", nome: "Documentos", rota: "/documentos", descricao: "Modelos e documentos gerados." },
  { id: "certidoes", nome: "Certidões", rota: "/certidoes", descricao: "Pedidos e acompanhamento de certidões." },
  { id: "leiloes", nome: "Leilões", rota: "/leiloes", descricao: "Leilões, editais e simulações." },
  { id: "honorarios", nome: "Cálculo de honorários", rota: "/honorarios", descricao: "Propostas e aprovação de honorários." },
  { id: "relatorios", nome: "Relatórios", rota: "/relatorios", descricao: "Relatórios gerenciais." },
  { id: "agentes", nome: "Agentes especialistas (IA)", rota: "/agentes", descricao: "Agentes de IA por área do direito." },
];

export const PRINCIPAIS = MODULOS.filter((m) => m.principal).map((m) => m.id);
export const OPCIONAIS = MODULOS.filter((m) => !m.principal).map((m) => m.id);
export const moduloPorId = (id: string) => MODULOS.find((m) => m.id === id);

/** Principais sempre; só ids conhecidos; Publicações acompanha Processos (e não existe sem ele). */
export function normalizarModulos(ids: Iterable<string>): string[] {
  const s = new Set([...ids].filter((id) => moduloPorId(id)));
  for (const id of PRINCIPAIS) s.add(id);
  if (s.has("processos")) s.add("publicacoes");
  else s.delete("publicacoes");
  return MODULOS.map((m) => m.id).filter((id) => s.has(id));
}

/**
 * Módulos que o usuário vê: os do escritório (todos, se o escritório ainda não configurou);
 * o sócio vê todos os do escritório, os demais só os que lhe foram atribuídos.
 */
export function modulosEfetivos(escritorio: string[] | null, usuario: { perfil: string; modulos: string[] }): string[] {
  const doEscritorio = new Set(escritorio ? normalizarModulos(escritorio) : MODULOS.map((m) => m.id));
  const doUsuario = usuario.perfil === "SOCIO" ? doEscritorio : new Set(normalizarModulos(usuario.modulos));
  return MODULOS.map((m) => m.id).filter((id) => doEscritorio.has(id) && doUsuario.has(id));
}

export const VERSAO_TERMO = "2026-12";
export const TERMO_TITULO = "Responsabilidade pelas atribuições";
export const TERMO_TEXTO = [
  "O escritório e o advogado que faz este cadastro são os responsáveis pelos módulos habilitados, pelos perfis e atribuições conferidos a cada usuário e pelas conexões com sistemas de inteligência artificial, assim como pelo uso que deles se fizer e pelos riscos dessas atribuições.",
  "Todo conteúdo gerado por inteligência artificial é rascunho e deve ser revisado por advogado antes de qualquer uso. Cabe ao escritório e ao advogado preservar o sigilo profissional e proteger os dados pessoais de clientes e partes, conferindo a política de dados de cada serviço de IA conectado.",
];
export const TERMO_FONTES = [
  { nome: "Lei 8.906/1994 (Estatuto da Advocacia e da OAB)", url: "https://www.planalto.gov.br/ccivil_03/leis/l8906.htm" },
  { nome: "Lei 13.709/2018 (Lei Geral de Proteção de Dados Pessoais)", url: "https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2018/lei/l13709.htm" },
];
