// Modelos padrão. O escritório pode editá-los, excluí-los ou criar outros na tela Documentos.
// Os fundamentos aparecem só na tela, para conferência; não entram no documento gerado.
const ENDERECO_ESCRITORIO =
  "Rua Nelson Gama de Oliveira, nº 311, 11º andar, conjunto 114, Morumbi, São Paulo/SP, CEP 05734-150";

const CPC = "https://www.planalto.gov.br/ccivil_03/_ato2015-2018/2015/lei/l13105.htm";
const LEI_7115 = "https://www.planalto.gov.br/ccivil_03/leis/l7115.htm";
const EOAB = "https://www.planalto.gov.br/ccivil_03/leis/l8906.htm";

export type Referencia = { texto: string; url: string };
export type ModeloPadrao = { nome: string; categoria: string; descricao: string; conteudo: string; referencias: Referencia[] };

const ASSINATURA_CLIENTE = `>> São Paulo, {{data.hoje}}.
>> ____________________________________________
>> **{{cliente.nome}}**`;

export const MODELOS_PADRAO: ModeloPadrao[] = [
  {
    nome: "Procuração ad judicia et extra (pessoa física)",
    categoria: "Procurações",
    descricao:
      "Para cliente pessoa física. A qualificação vem do cadastro do cliente; o que faltar sai em vermelho para completar no Word. Confira os poderes especiais antes de colher a assinatura.",
    referencias: [{ texto: "Código de Processo Civil (Lei nº 13.105/2015), art. 105: procuração geral para o foro e poderes especiais", url: `${CPC}#art105` }],
    conteudo: `# PROCURAÇÃO AD JUDICIA ET EXTRA
**OUTORGANTE:** **{{cliente.nome}}**, {{cliente.qualificacao}}.
**OUTORGADO:** **{{advogado.nome}}**, advogado inscrito na OAB/{{advogado.oab}}, integrante de **PACHECOS ADVOGADOS ASSOCIADOS**, com escritório na ${ENDERECO_ESCRITORIO}.
**PODERES:** pelo presente instrumento, o(a) outorgante nomeia e constitui seu bastante procurador o outorgado, a quem confere os poderes da cláusula __ad judicia et extra__, para o foro em geral, em qualquer juízo, instância ou tribunal, podendo propor as ações competentes e defendê-lo(a) nas contrárias, seguindo umas e outras até final decisão, usando os recursos legais e acompanhando-os, conferindo-lhe ainda **poderes especiais** para receber citação, confessar, reconhecer a procedência do pedido, transigir, desistir, renunciar ao direito sobre o qual se funda a ação, receber, dar quitação, firmar compromisso e assinar declaração de hipossuficiência econômica, nos termos do art. 105 do Código de Processo Civil, podendo ainda substabelecer, com ou sem reserva de poderes.
${ASSINATURA_CLIENTE}`,
  },
  {
    nome: "Procuração ad judicia et extra (pessoa jurídica)",
    categoria: "Procurações",
    descricao:
      "Para cliente pessoa jurídica. CNPJ e sede vêm do cadastro; nome, qualificação e cargo do representante legal são informados na hora de gerar. Confira no contrato ou estatuto social quem tem poderes para outorgar a procuração.",
    referencias: [
      { texto: "Código de Processo Civil, art. 75, VIII: representação da pessoa jurídica em juízo", url: `${CPC}#art75` },
      { texto: "Código de Processo Civil, art. 105: procuração geral para o foro e poderes especiais", url: `${CPC}#art105` },
    ],
    conteudo: `# PROCURAÇÃO AD JUDICIA ET EXTRA
**OUTORGANTE:** **{{cliente.nome}}**, {{cliente.qualificacao}}, neste ato representada por seu {{representante.cargo}}, **{{representante.nome}}**, {{representante.qualificacao}}, na forma de seus atos constitutivos.
**OUTORGADO:** **{{advogado.nome}}**, advogado inscrito na OAB/{{advogado.oab}}, integrante de **PACHECOS ADVOGADOS ASSOCIADOS**, com escritório na ${ENDERECO_ESCRITORIO}.
**PODERES:** pelo presente instrumento, a outorgante nomeia e constitui seu bastante procurador o outorgado, a quem confere os poderes da cláusula __ad judicia et extra__, para o foro em geral, em qualquer juízo, instância ou tribunal, podendo propor as ações competentes e defendê-la nas contrárias, seguindo umas e outras até final decisão, usando os recursos legais e acompanhando-os, conferindo-lhe ainda **poderes especiais** para receber citação, confessar, reconhecer a procedência do pedido, transigir, desistir, renunciar ao direito sobre o qual se funda a ação, receber, dar quitação e firmar compromisso, nos termos do art. 105 do Código de Processo Civil, podendo ainda substabelecer, com ou sem reserva de poderes.
>> São Paulo, {{data.hoje}}.
>> ____________________________________________
>> **{{cliente.nome}}**
>> {{representante.nome}} ({{representante.cargo}})`,
  },
  {
    nome: "Declaração de hipossuficiência",
    categoria: "Declarações",
    descricao:
      "Para pessoa física que pede a gratuidade da justiça. Pessoa jurídica precisa demonstrar a impossibilidade de pagar as custas: não use este modelo isolado para ela.",
    referencias: [
      { texto: "Código de Processo Civil, art. 98: direito à gratuidade da justiça", url: `${CPC}#art98` },
      { texto: "Código de Processo Civil, art. 99, § 3º: presunção da alegação de insuficiência da pessoa natural", url: `${CPC}#art99` },
      { texto: "Lei nº 7.115/1983, art. 1º: declaração de pobreza firmada pelo interessado", url: LEI_7115 },
    ],
    conteudo: `# DECLARAÇÃO DE HIPOSSUFICIÊNCIA ECONÔMICA
**{{cliente.nome}}**, {{cliente.qualificacao}}, **DECLARA**, sob as penas da lei, que não possui condições de arcar com as custas processuais e os honorários advocatícios sem prejuízo do próprio sustento e de sua família, razão pela qual requer os benefícios da **gratuidade da justiça**, nos termos dos arts. 98 e 99 do Código de Processo Civil e da Lei nº 7.115/1983.
Por ser verdade, firma a presente declaração.
${ASSINATURA_CLIENTE}`,
  },
  {
    nome: "Declaração de endereço (residência)",
    categoria: "Declarações",
    descricao:
      "Quando o cliente não tem comprovante de residência em seu nome. O endereço vem do cadastro; o tempo de residência é informado na hora de gerar.",
    referencias: [{ texto: "Lei nº 7.115/1983, arts. 1º e 2º: declaração de residência e responsabilidade por declaração falsa", url: LEI_7115 }],
    conteudo: `# DECLARAÇÃO DE RESIDÊNCIA
**{{cliente.nome}}**, {{cliente.nacionalidade}}, {{cliente.estadoCivil}}, {{cliente.profissao}}, portador(a) do RG nº {{cliente.rg}} e inscrito(a) no CPF sob o nº {{cliente.cpfCnpj}}, **DECLARA**, para os devidos fins e sob as penas da lei, nos termos da Lei nº 7.115/1983, que reside e tem domicílio na **{{cliente.endereco}}, {{cliente.cidade}}/{{cliente.uf}}, CEP {{cliente.cep}}**, há {{declaracao.tempo_residencia}}.
Declara, ainda, estar ciente de que a falsidade desta declaração sujeita o declarante às sanções civis, administrativas e criminais previstas na legislação aplicável.
${ASSINATURA_CLIENTE}`,
  },
  {
    nome: "Contrato de honorários advocatícios (processo)",
    categoria: "Contratos",
    descricao:
      "Para atuação em processo judicial. Os dados do processo vêm do cadastro; valor, forma de pagamento e percentual de êxito são informados na hora de gerar.",
    referencias: [{ texto: "Lei nº 8.906/1994 (Estatuto da Advocacia e da OAB), arts. 22, 23 e 24: honorários contratuais e de sucumbência", url: EOAB }],
    conteudo: `# CONTRATO DE PRESTAÇÃO DE SERVIÇOS ADVOCATÍCIOS E HONORÁRIOS
**CONTRATANTE:** **{{cliente.nome}}**, {{cliente.qualificacao}}.
**CONTRATADA:** **PACHECOS ADVOGADOS ASSOCIADOS**, com escritório na ${ENDERECO_ESCRITORIO}, neste ato representada por **{{advogado.nome}}**, OAB/{{advogado.oab}}.
As partes acima identificadas têm entre si justo e contratado o presente instrumento, que se regerá pelas cláusulas seguintes e pela Lei nº 8.906/1994 (Estatuto da Advocacia e da OAB).
## CLÁUSULA PRIMEIRA: DO OBJETO
A CONTRATADA prestará serviços advocatícios ao CONTRATANTE em: **{{processo.titulo}}** (processo nº {{processo.numero}}, {{processo.vara}}, {{processo.comarca}}).
## CLÁUSULA SEGUNDA: DOS HONORÁRIOS
Pelos serviços, o CONTRATANTE pagará à CONTRATADA honorários de **R$ {{honorarios.valor}}**, da seguinte forma: {{honorarios.forma_pagamento}}.
Parágrafo único. Em caso de êxito, serão devidos ainda honorários de **{{honorarios.percentual_exito}}%** sobre o proveito econômico obtido, sem prejuízo dos honorários de sucumbência, que pertencem à CONTRATADA.
## CLÁUSULA TERCEIRA: DAS DESPESAS
Custas, emolumentos, perícias, diligências e demais despesas do processo correm por conta do CONTRATANTE e não estão incluídas nos honorários.
## CLÁUSULA QUARTA: DO FORO
Fica eleito o foro da Comarca de São Paulo/SP para dirimir questões oriundas deste contrato.
E, por estarem justas e contratadas, as partes assinam o presente em duas vias de igual teor.
>> São Paulo, {{data.hoje}}.
>> ____________________________________________
>> **{{cliente.nome}}** (CONTRATANTE)
>> ____________________________________________
>> **PACHECOS ADVOGADOS ASSOCIADOS** (CONTRATADA)`,
  },
  {
    nome: "Contrato de honorários advocatícios (consultivo)",
    categoria: "Contratos",
    descricao:
      "Para casos e projetos do consultivo (parecer, contratos, holding, planejamento). Os dados do caso vêm do cadastro do consultivo; valor e forma de pagamento são informados na hora de gerar.",
    referencias: [{ texto: "Lei nº 8.906/1994 (Estatuto da Advocacia e da OAB), arts. 22 e 24: honorários contratuais", url: EOAB }],
    conteudo: `# CONTRATO DE PRESTAÇÃO DE SERVIÇOS ADVOCATÍCIOS CONSULTIVOS
**CONTRATANTE:** **{{cliente.nome}}**, {{cliente.qualificacao}}.
**CONTRATADA:** **PACHECOS ADVOGADOS ASSOCIADOS**, com escritório na ${ENDERECO_ESCRITORIO}, neste ato representada por **{{advogado.nome}}**, OAB/{{advogado.oab}}.
As partes têm entre si justo e contratado o presente instrumento, que se regerá pelas cláusulas seguintes e pela Lei nº 8.906/1994 (Estatuto da Advocacia e da OAB).
## CLÁUSULA PRIMEIRA: DO OBJETO
A CONTRATADA prestará ao CONTRATANTE serviços de **{{caso.servico}}** ({{caso.area}}), no caso **{{caso.titulo}}**: {{caso.descricao}}.
## CLÁUSULA SEGUNDA: DO PRAZO
A entrega prevista é **{{caso.prazoEntrega}}**, desde que o CONTRATANTE forneça os documentos e informações solicitados.
## CLÁUSULA TERCEIRA: DOS HONORÁRIOS
Pelos serviços, o CONTRATANTE pagará à CONTRATADA honorários de **R$ {{honorarios.valor}}**, da seguinte forma: {{honorarios.forma_pagamento}}.
## CLÁUSULA QUARTA: DAS DESPESAS
Taxas, emolumentos, certidões, registros e demais despesas correm por conta do CONTRATANTE e não estão incluídas nos honorários.
## CLÁUSULA QUINTA: DO FORO
Fica eleito o foro da Comarca de São Paulo/SP para dirimir questões oriundas deste contrato.
E, por estarem justas e contratadas, as partes assinam o presente em duas vias de igual teor.
>> São Paulo, {{data.hoje}}.
>> ____________________________________________
>> **{{cliente.nome}}** (CONTRATANTE)
>> ____________________________________________
>> **PACHECOS ADVOGADOS ASSOCIADOS** (CONTRATADA)`,
  },
  {
    nome: "Recibo de honorários",
    categoria: "Recibos",
    descricao: "Recibo de pagamento de honorários. Valor e valor por extenso são informados na hora de gerar.",
    referencias: [],
    conteudo: `# RECIBO
**PACHECOS ADVOGADOS ASSOCIADOS** declara que recebeu de **{{cliente.nome}}**, CPF/CNPJ {{cliente.cpfCnpj}}, a importância de **R$ {{recibo.valor}}** ({{recibo.valor_extenso}}), referente a honorários advocatícios em **{{processo.titulo}}**, dando plena e geral quitação quanto ao valor recebido.
>> São Paulo, {{data.hoje}}.
>> ____________________________________________
>> **{{advogado.nome}}**
>> OAB/{{advogado.oab}}`,
  },
];

/** Fundamentos de um modelo padrão (pelo nome), para exibir na tela. */
export const referenciasDe = (nome: string) => MODELOS_PADRAO.find((m) => m.nome === nome)?.referencias ?? [];

/** Dados para gravar no banco (sem as referências, que ficam no código). */
export const dadosModelosPadrao = () => MODELOS_PADRAO.map(({ nome, categoria, descricao, conteudo }) => ({ nome, categoria, descricao, conteudo }));
