// Texto dos modelos de documento: marcações, campos e preenchimento. Sem acesso a arquivos,
// pode ser usado também no navegador (prévia ao vivo).

export interface Trecho {
  texto: string;
  negrito?: boolean;
  sublinhado?: boolean;
  pendente?: boolean;
}

/** Quebra a linha em trechos com negrito, sublinhado e campos pendentes. */
export function trechos(linha: string, negritoBase = false): Trecho[] {
  const partes = linha.split(/(\*\*.+?\*\*|__[^_\s][^_]*?__|\[PREENCHER: [^\]]+\])/g).filter(Boolean);
  return partes.map((p) => {
    if (p.startsWith("**") && p.endsWith("**")) return { texto: p.slice(2, -2), negrito: true };
    if (/^__[^_\s][^_]*__$/.test(p)) return { texto: p.slice(2, -2), sublinhado: true, negrito: negritoBase };
    if (p.startsWith("[PREENCHER:")) return { texto: p, pendente: true };
    return { texto: p, negrito: negritoBase };
  });
}

/** Substitui {{campos}}; os que não têm valor viram [PREENCHER: campo]. */
export function preencher(texto: string, campos: Record<string, string | null | undefined>): string {
  return texto.replace(/\{\{\s*([\w.]+)\s*\}\}/g, (_, nome: string) => {
    const valor = campos[nome]?.trim();
    return valor ? valor : `[PREENCHER: ${nome}]`;
  });
}

const MESES = ["janeiro", "fevereiro", "março", "abril", "maio", "junho", "julho", "agosto", "setembro", "outubro", "novembro", "dezembro"];

export function dataPorExtenso(d: Date): string {
  const [ano, mes, dia] = new Intl.DateTimeFormat("en-CA", { timeZone: "America/Sao_Paulo" }).format(d).split("-").map(Number);
  return `${dia} de ${MESES.at(mes - 1)} de ${ano}`;
}

/** Campos que podem ser usados nos modelos, com a descrição mostrada na tela. */
export const CAMPOS_DISPONIVEIS: Record<string, string> = {
  "cliente.nome": "Nome ou razão social",
  "cliente.qualificacao": "Qualificação completa (nacionalidade, estado civil, profissão, documentos e endereço)",
  "cliente.cpfCnpj": "CPF ou CNPJ",
  "cliente.rg": "RG",
  "cliente.nacionalidade": "Nacionalidade",
  "cliente.estadoCivil": "Estado civil",
  "cliente.profissao": "Profissão",
  "cliente.endereco": "Endereço",
  "cliente.cidade": "Cidade",
  "cliente.uf": "UF",
  "cliente.cep": "CEP",
  "cliente.email": "E-mail",
  "cliente.telefone": "Telefone",
  "processo.numero": "Número do processo",
  "processo.titulo": "Título do caso",
  "processo.vara": "Vara",
  "processo.comarca": "Comarca ou foro",
  "processo.tribunal": "Tribunal",
  "processo.parteContraria": "Parte contrária",
  "processo.valorCausa": "Valor da causa",
  "caso.titulo": "Título do caso consultivo",
  "caso.servico": "Tipo de serviço do caso (parecer, contrato, holding...)",
  "caso.area": "Área do direito do caso",
  "caso.descricao": "Descrição do caso",
  "caso.prazoEntrega": "Prazo de entrega do caso",
  "advogado.nome": "Advogado responsável",
  "advogado.oab": "OAB do advogado",
  "data.hoje": "Data de hoje por extenso",
};
