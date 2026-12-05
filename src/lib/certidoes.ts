// Catálogo de certidões que o escritório costuma pedir.
// Os dados exigidos e os endereços mudam: confira sempre no site do órgão antes de solicitar.

export type DadoCertidao = "nome" | "cpfCnpj" | "rg" | "nascimento" | "mae" | "endereco";

export const NOMES_DADO: Record<DadoCertidao, string> = {
  nome: "Nome ou razão social",
  cpfCnpj: "CPF ou CNPJ",
  rg: "RG",
  nascimento: "Nascimento ou abertura",
  mae: "Nome da mãe",
  endereco: "Endereço",
};

/** "rg, nome da mãe" para mensagens, mantendo as siglas em maiúsculas. */
export const listarFaltantes = (f: DadoCertidao[]) =>
  f.map((x) => (x === "rg" || x === "cpfCnpj" ? NOMES_DADO[x] : NOMES_DADO[x].toLowerCase())).join(", ");

export interface OrgaoCertidao {
  codigo: string;
  grupo: "Tribunais" | "Fóruns" | "Órgãos públicos" | "Cartórios de protesto";
  nome: string;
  exige: DadoCertidao[];
  somentePJ?: boolean;
  url?: string;
}

export const ORGAOS_CERTIDAO: OrgaoCertidao[] = [
  { codigo: "tjsp-civel", grupo: "Tribunais", nome: "TJSP, distribuição cível", exige: ["nome", "cpfCnpj", "rg", "mae"], url: "https://esaj.tjsp.jus.br/sco/abrirCadastro.do" },
  { codigo: "tjsp-criminal", grupo: "Tribunais", nome: "TJSP, distribuição criminal", exige: ["nome", "cpfCnpj", "rg", "nascimento", "mae"], url: "https://esaj.tjsp.jus.br/sco/abrirCadastro.do" },
  { codigo: "trt2", grupo: "Tribunais", nome: "TRT-2, ações trabalhistas", exige: ["nome", "cpfCnpj"] },
  { codigo: "trf3", grupo: "Tribunais", nome: "Justiça Federal da 3ª Região", exige: ["nome", "cpfCnpj", "nascimento", "mae"] },
  { codigo: "foro-local", grupo: "Fóruns", nome: "Distribuidor do fórum da comarca", exige: ["nome", "cpfCnpj", "nascimento", "mae", "endereco"] },
  { codigo: "rfb-pgfn", grupo: "Órgãos públicos", nome: "Receita Federal e PGFN (certidão conjunta)", exige: ["cpfCnpj"] },
  { codigo: "cndt", grupo: "Órgãos públicos", nome: "CNDT, débitos trabalhistas (TST)", exige: ["cpfCnpj"], url: "https://cndt-certidao.tst.jus.br/inicio.faces" },
  { codigo: "fgts", grupo: "Órgãos públicos", nome: "Regularidade do FGTS (Caixa)", exige: ["cpfCnpj"], somentePJ: true, url: "https://consulta-crf.caixa.gov.br/consultacrf/pages/consultaEmpregador.jsf" },
  { codigo: "sefaz", grupo: "Órgãos públicos", nome: "Fazenda Estadual, dívida ativa", exige: ["cpfCnpj"] },
  { codigo: "prefeitura", grupo: "Órgãos públicos", nome: "Prefeitura, tributos municipais", exige: ["cpfCnpj", "endereco"] },
  { codigo: "protesto-nacional", grupo: "Cartórios de protesto", nome: "Central nacional de protestos (CENPROT)", exige: ["cpfCnpj"], url: "https://www.pesquisaprotesto.com.br/" },
  { codigo: "protesto-local", grupo: "Cartórios de protesto", nome: "Cartório de protestos da comarca", exige: ["nome", "cpfCnpj", "endereco"] },
];

export const orgaoPorCodigo = (codigo: string) => ORGAOS_CERTIDAO.find((o) => o.codigo === codigo);

export type DadosPesquisado = Partial<Record<DadoCertidao, string | null>> & { tipo: "FISICA" | "JURIDICA" };

/** Dados que faltam para pedir a certidão no órgão. RG e nome da mãe não se aplicam a empresas. */
export function dadosFaltantes(orgao: OrgaoCertidao, d: DadosPesquisado): DadoCertidao[] {
  return orgao.exige.filter((campo) => {
    if (d.tipo === "JURIDICA" && (campo === "rg" || campo === "mae")) return false;
    return !d[campo]?.toString().trim();
  });
}

export const STATUS_CERTIDAO = {
  PENDENTE: "A solicitar",
  SOLICITADA: "Solicitada",
  NEGATIVA: "Emitida, negativa",
  POSITIVA: "Emitida, positiva",
  INDISPONIVEL: "Não emitida",
} as const;
