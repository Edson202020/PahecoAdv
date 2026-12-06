// Campos dos modelos de documento: quais o sistema preenche, quais ficam para o usuário completar
// e dados fictícios para o exemplo de preenchimento.
import { CAMPOS_DISPONIVEIS, preencher } from "./modelo-texto";

const PADRAO_CAMPO = /\{\{\s*([\w.]+)\s*\}\}/g;

/** Nomes dos {{campos}} usados no texto, na ordem em que aparecem, sem repetição. */
export function camposDoTexto(texto: string): string[] {
  return [...new Set([...texto.matchAll(PADRAO_CAMPO)].map((m) => m[1]))];
}

/** Campos que o sistema não preenche sozinho (ex.: honorarios.valor): o usuário completa na hora de gerar. */
export const camposLivres = (texto: string) => camposDoTexto(texto).filter((c) => !(c in CAMPOS_DISPONIVEIS));

/** Rótulo legível para um campo livre: "honorarios.forma_pagamento" vira "Honorários: forma pagamento". */
export function rotuloCampo(campo: string): string {
  if (campo in CAMPOS_DISPONIVEIS) return CAMPOS_DISPONIVEIS[campo];
  const ACENTOS: Record<string, string> = {
    honorarios: "Honorários", representante: "Representante", recibo: "Recibo", declaracao: "Declaração",
    percentual: "percentual", exito: "êxito", forma: "forma", pagamento: "pagamento", extenso: "por extenso",
    qualificacao: "qualificação", servico: "serviço", endereco: "endereço", objeto: "objeto",
  };
  const [grupo, ...resto] = campo.split(".");
  const palavra = (p: string) => ACENTOS[p] ?? p;
  const titulo = palavra(grupo).charAt(0).toUpperCase() + palavra(grupo).slice(1);
  return resto.length ? `${titulo}: ${resto.join(" ").split("_").map(palavra).join(" ")}` : titulo;
}

/** Valores de entrada livre enviados pelo formulário de geração (prefixo "livre."). */
export function lerCamposLivres(dados: FormData, texto: string): Record<string, string> {
  const r: Record<string, string> = {};
  for (const c of camposLivres(texto)) {
    const v = String(dados.get(`livre.${c}`) ?? "").trim().slice(0, 2000);
    if (v) r[c] = v;
  }
  return r;
}

/** Dados fictícios para o exemplo de preenchimento (nenhum dado real de cliente). */
export const EXEMPLO_CAMPOS: Record<string, string> = {
  "cliente.nome": "MARIA EXEMPLO DA SILVA",
  "cliente.qualificacao":
    "brasileira, casada, comerciante, portadora do RG nº 00.000.000-0, inscrita no CPF sob o nº 000.000.000-00, residente e domiciliada na Rua dos Exemplos, nº 100, São Paulo/SP, CEP 00000-000",
  "cliente.cpfCnpj": "000.000.000-00",
  "cliente.rg": "00.000.000-0",
  "cliente.nacionalidade": "brasileira",
  "cliente.estadoCivil": "casada",
  "cliente.profissao": "comerciante",
  "cliente.endereco": "Rua dos Exemplos, nº 100",
  "cliente.cidade": "São Paulo",
  "cliente.uf": "SP",
  "cliente.cep": "00000-000",
  "cliente.email": "maria@exemplo.com.br",
  "cliente.telefone": "(11) 90000-0000",
  "processo.numero": "0000000-00.2026.8.26.0100",
  "processo.titulo": "Maria Exemplo x Empresa Fictícia Ltda.",
  "processo.vara": "1ª Vara Cível",
  "processo.comarca": "Foro Central da Comarca de São Paulo",
  "processo.tribunal": "TJSP",
  "processo.parteContraria": "EMPRESA FICTÍCIA LTDA.",
  "processo.valorCausa": "R$ 50.000,00",
  "caso.titulo": "Planejamento sucessório da família Exemplo",
  "caso.servico": "Holding familiar",
  "caso.area": "Família e sucessões",
  "caso.descricao": "Estruturação de holding patrimonial e acordo de quotistas",
  "caso.prazoEntrega": "30/03/2027",
  "advogado.nome": "NOME DO ADVOGADO",
  "advogado.oab": "SP 000.000",
  "data.hoje": "6 de dezembro de 2026",
  "honorarios.valor": "5.000,00 (cinco mil reais)",
  "honorarios.forma_pagamento": "entrada de R$ 2.000,00 e três parcelas mensais de R$ 1.000,00",
  "honorarios.percentual_exito": "20",
  "representante.nome": "JOÃO EXEMPLO SOUZA",
  "representante.qualificacao":
    "brasileiro, casado, administrador, portador do RG nº 00.000.000-0, inscrito no CPF sob o nº 000.000.000-00",
  "representante.cargo": "sócio administrador",
  "recibo.valor": "1.000,00",
  "recibo.valor_extenso": "mil reais",
  "declaracao.tempo_residencia": "5 (cinco) anos",
};

/** Texto do modelo preenchido com os dados de exemplo; campos sem exemplo saem como [PREENCHER: ...]. */
export const exemploPreenchido = (texto: string) => preencher(texto, EXEMPLO_CAMPOS);

// ---------- Prévia na tela ----------

export type LinhaPrevia = { tipo: "titulo" | "subtitulo" | "centro" | "paragrafo"; texto: string };

/** Quebra o texto em linhas com o mesmo significado das marcações usadas no Word. */
export function linhasPrevia(texto: string): LinhaPrevia[] {
  return texto
    .split(/\r?\n/)
    .map((l) => l.trimEnd())
    .filter((l) => l.trim() !== "")
    .map((l) =>
      l.startsWith("# ") ? { tipo: "titulo", texto: l.slice(2) }
      : l.startsWith("## ") ? { tipo: "subtitulo", texto: l.slice(3) }
      : l.startsWith(">> ") ? { tipo: "centro", texto: l.slice(3) }
      : { tipo: "paragrafo", texto: l },
    );
}
