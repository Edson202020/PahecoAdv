# Sistema de gestão · Pachecos Advogados Associados

Sistema interno do escritório para processos, prazos, clientes, publicações, financeiro e documentos.
A especificação completa está no documento "Especificação do Sistema de Gestão Jurídica".

## O que já funciona

- Login com perfis (sócio, advogado, estagiário, secretaria) e registro de auditoria
- Clientes (validação de CPF e CNPJ)
- Processos e casos consultivos (validação do número CNJ), clientes vinculados e andamentos
- Agenda: prazos, audiências, reuniões e tarefas, com atrasados, hoje e próximos (Pendências) e visões **diária,
  semanal e mensal**, cada uma em **lista ou calendário**, com navegação (anterior, hoje, próximo, ir para a data),
  cores por tipo e filtro "só os meus" ou "todo o escritório"
- Exclusão de processos, casos do consultivo e publicações com **duplo comando** (caixa de ciência e a palavra EXCLUIR),
  configurável por tipo na Configuração do escritório. A tela mostra o que será apagado junto e o que só perde o vínculo;
  processo ou caso com horas apontadas não pode ser excluído (encerre-o). Publicação excluída sai das telas, mas o
  registro fica guardado para a consulta automática não importá-la de novo
- Identidade visual: o escritório e cada advogado podem **colar (Ctrl+V) ou enviar o timbrado** (cabeçalho e rodapé,
  PNG ou JPEG até 1 MB) e escolher as **cores** do sistema. O timbrado sai nos documentos Word gerados e nas páginas de
  impressão (proposta de honorários, relatório do consultivo); o do advogado prevalece sobre o do escritório
- Documentos: modelos com campos que puxam os dados do cliente, do processo ou do caso do consultivo. Vêm prontos
  (para instalar) procuração ad judicia et extra de pessoa física e de pessoa jurídica, declaração de hipossuficiência,
  declaração de endereço, contrato de honorários (processo e consultivo) e recibo, cada um com **exemplo de
  preenchimento** (dados fictícios) na tela e em Word, e com as referências legais e o link para conferir. Campos que o
  sistema não tem (valor dos honorários, representante da empresa...) são pedidos na hora de gerar; o que faltar sai
  como [PREENCHER] em vermelho. Novos modelos podem ser cadastrados digitando o texto ou **buscados na pasta**
  (arquivo .docx ou .txt, inclusive de pastas sincronizadas do Drive, OneDrive ou Dropbox) **ou na nuvem** (link
  público do Google Docs/Drive, OneDrive, SharePoint ou Dropbox, até 5 MB)
- Cálculo de prazos em dias úteis ou corridos, com feriados cadastrados e recesso de 20/12 a 20/01;
  todo prazo fica "aguardando confirmação" até um advogado conferir
- Painel inicial por usuário: saudação com a data, atalhos (novo prazo, processo, caso, cliente, gerar documento),
  indicadores clicáveis (atrasados, hoje, prazos a confirmar, publicações a tratar, processos ativos), agenda de
  atrasados, hoje e próximos 7 dias, publicações pendentes, entregas do consultivo e resumo do a receber
- Menu lateral agrupado (Jurídico, Clientes, Gestão, Administração) com ícones e rolagem; telas longas de processo e
  caso consultivo têm índice de seções no topo; telas sem permissão mostram aviso em vez de erro
- Cadastro de usuários e de feriados (somente sócio)
- Instalável no celular (manifesto web)

- Publicações (caixa de entrada) e andamentos automáticos pelo DataJud
- Financeiro: resumo, saldo por conta, lançamentos a receber e a pagar, faturas e honorários por processo

- Atendimentos (CRM): funil do primeiro contato ao contrato fechado, com conversão do contato em cliente
  (CPF ou CNPJ validado; se o documento já existe, liga ao cliente cadastrado)
- Leilões: leiloeiro, imóvel, ocupação, datas do edital, lançamento das datas na agenda e simulação de resultado
  (comissão, ITBI, registro, imissão, manutenção e imposto sobre ganho de capital da pessoa física pelas alíquotas
  progressivas da Lei 13.259/2016). A senha do arrematante não é guardada no sistema.
- Pedido de certidões: puxa os dados da ficha do cliente, confere o que cada órgão costuma exigir, acompanha cada
  certidão (solicitada, negativa, positiva, validade) e completa a ficha do cliente com dados que estavam em branco
- Consultivo: casos e demandas sem processo (parecer, contratos, societário, holding, planejamento sucessório...)
  por cliente, com responsável, prazo de entrega e forma de cobrança (hora, fixo, mensal, pro bono).
  Cada caso traz o **procedimento interno** (conflito de interesses, contrato, revisão pelo sócio, entrega, faturamento,
  arquivamento, mais etapas próprias), a **agenda do caso** (prazo interno, providência, lembrete, reunião), que vai
  para a Agenda do responsável e do sócio e pode ser **interna ou compartilhada com o cliente**, o **timesheet** com
  cronômetro e faturamento das horas no financeiro, e **custas e despesas** (reembolsáveis ou não), também lançadas no
  financeiro. O relatório ao cliente (imprimível em PDF) mostra só o que foi compartilhado.
- Timesheet nos processos e no consultivo (com cronômetro), com valor da hora e marcação de faturável
- Cálculo de honorários: horas técnicas, honorário fixo, deslocamentos, custos administrativos e despesas diversas,
  com desconto, parcelamento e proposta imprimível. Vincula ao cliente e, se quiser, ao processo ou ao caso consultivo,
  e importa as horas faturáveis pendentes do timesheet dessa pasta. A aprovação (data, quem aprovou, por qual meio e
  quem registrou) aparece na pasta do cliente, do processo e do consultivo e lança no financeiro os honorários
  parcelados e o reembolso dos custos; as horas importadas ficam faturadas, sem risco de cobrança em dobro.
  Advogados elaboram; o sócio ou o financeiro registra a aprovação.
- Agentes especialistas (IA): 20 agentes por área (civil, trabalhista, previdenciário, tributário, família, holding,
  penal, consumidor, imobiliário e outras), cada um com as leis oficiais no Planalto e os portais de jurisprudência
  do STF, STJ, TST e TJSP. Em cada processo e caso consultivo, **uma lista de áreas com rolagem define o núcleo** de agentes da
  pasta (vêm sugeridas pela área). Dá para consultar um agente ou fazer a **reunião do núcleo**: os especialistas
  analisam em paralelo e um coordenador consolida convergências, divergências, estratégia, pendências e pontos a
  conferir. Os dados cadastrados da pasta podem ir junto (sem CPF, RG, endereço ou contatos), e cada consulta fica
  no histórico da pasta. Regras fixas: nada de lei ou julgado inventado; precedente incerto vira
  "[PESQUISAR PRECEDENTE]"; toda citação traz o link oficial e a frase CONFERIR INFORMAÇÃO NO TRIBUNAL OU LINK, em
  vermelho; sem travessões. O texto é rascunho para revisão do advogado.
  **Padrões de redação**: cada agente (e todos de uma vez) pode ter o padrão do escritório, definido pelo sócio, e o
  padrão pessoal de cada advogado, que prevalece sobre o do escritório; as regras fixas sempre prevalecem sobre ambos.
  **Sistemas de IA**: Claude (Anthropic), ChatGPT (OpenAI), Gemini (Google) ou outro serviço com API no formato OpenAI,
  conectados pela chave de API vinculada ao login do advogado (só ele usa) ou ao escritório (todos usam). A chave fica
  cifrada no banco (AES-256-GCM) e não volta à tela. Na consulta, escolhe-se um ou vários sistemas para comparar.
- Módulos e responsabilidade: na **Configuração do escritório** (sócio) e no cadastro de cada usuário, caixas de seleção
  definem os módulos. Partes e clientes, Agenda, Financeiro e Secretária IA são **principais e não podem ser retirados**;
  Publicações entra **automaticamente** com Processos e quando um processo é cadastrado para o responsável. O menu e o
  acesso direto pelo endereço respeitam os módulos (e, além deles, as permissões do perfil). Todo cadastro de módulos,
  usuários e sistemas de IA exige o aceite do **termo de responsabilidade pelas atribuições**, registrado com data e autor.
- NotebookLM (Google): como não há API pública de consulta, cada pasta guarda o link do seu caderno e o sistema prepara as
  instruções do agente (regras, padrões e dados da pasta) para colar no chat do caderno.
- Relatórios: prazos por responsável, carteira por área e responsável, funil de atendimentos e, para quem tem
  acesso ao financeiro, recebido e pago nos últimos 6 meses (imprimível em PDF)

Ainda dependem de contratação ou credenciais externas e não estão no sistema: Radar de distribuição por CPF/CNPJ,
busca por OAB em todos os tribunais, certificado A1 para processos em segredo de justiça, emissão de NFS-e e boletos,
envio por WhatsApp e portal do cliente.

## Tecnologia

Next.js 15 (React 19), TypeScript, Tailwind CSS, PostgreSQL com Prisma, NextAuth.

## Implantação (nuvem ou rede local)

Passo a passo em [`implantacao/PASSO-A-PASSO.md`](implantacao/PASSO-A-PASSO.md) e manual completo em Word e PDF, com a apresentação do sistema, em [`implantacao/documentacao`](implantacao/documentacao): Vercel + Supabase, ou servidor
no escritório com Docker (`docker compose up -d --build`), com rotinas automáticas e backup diário.

## Como rodar localmente

```bash
cp .env.example .env            # ajuste DATABASE_URL e gere NEXTAUTH_SECRET
npm install
npx prisma migrate deploy
ADMIN_NOME="Seu nome" ADMIN_EMAIL="voce@escritorio.com.br" ADMIN_SENHA="uma-senha-forte" npm run seed
npm run dev                     # http://localhost:3000
```

O `seed` cria o primeiro usuário sócio e os feriados nacionais fixos do ano atual e do próximo.
Carnaval, Corpus Christi, feriados municipais e suspensões de cada tribunal devem ser cadastrados na tela Feriados.

## Publicações e andamentos automáticos

- Tela **Publicações**: caixa de entrada (pendentes, tratadas, descartadas), vínculo ao processo pelo número CNJ,
  distribuição ao responsável e botão "Criar prazo", que abre o cálculo já com a data de disponibilização.
- **DataJud (CNJ)**: `npm run sincronizar:datajud` busca novos movimentos de todos os processos ativos com número CNJ
  e grava como andamentos. Exige `DATAJUD_API_KEY`. Na hospedagem, um agendador chama `POST /api/cron/datajud`
  com o cabeçalho `Authorization: Bearer <CRON_SECRET>`.
- **Consultas automáticas às 6h, 11h e 15h (Brasília), dias úteis**: `/api/cron/publicacoes/06`, `/11` e `/15`
  consultam o **DJEN** (CNJ) pelas OABs dos sócios e advogados ativos (e as de `PUBLICACOES_OABS`) e a **AASP**
  (se houver `AASP_API_KEY`). Desde 29/11/2024 os atos judiciais do **STJ** são publicados no DJEN, então entram
  pela mesma consulta. Cada execução fica registrada no painel "Consultas automáticas" da tela Publicações,
  que também tem o botão "Consultar agora". O **DJe do STF** e o **Diário Eletrônico da OAB** não têm API
  pública conhecida: o painel mostra o link do portal oficial para conferência manual.
  O endereço e os campos da API do DJEN devem ser conferidos com a documentação do CNJ (`DJEN_API_URL` permite trocar).
  Os nomes dos campos da AASP também ainda devem ser conferidos com a documentação técnica da AASP.

## Secretária assistente (WhatsApp)

Tela **Secretária (WhatsApp)**: as mensagens recebidas no número do escritório (WhatsApp Business Platform, API oficial
da Meta) chegam pelo webhook `/api/whatsapp` e são guardadas na **pasta do cliente**, reconhecido pelo telefone
(com ou sem +55 e nono dígito). Número desconhecido: arquivar na pasta de um cliente ou abrir um **atendimento** no CRM.
Para cada mensagem, a secretária agenda **prazo, providência, lembrete ou reunião** na agenda do **responsável**
(sugerido pelo processo) e, marcado por padrão, na do **sócio administrador**, com a mensagem original na descrição.
A data citada na mensagem ("15/12", "3 de fevereiro", "amanhã") já vem sugerida.

Configuração na Meta (Meta for Developers): app do tipo Business com o produto WhatsApp; em *WhatsApp > Configuração >
Webhook*, URL de retorno `https://<domínio>/api/whatsapp` e token de verificação igual a `WHATSAPP_VERIFY_TOKEN`;
assinar o campo **messages**; copiar a chave secreta do app (*Configurações do app > Básico*) para `WHATSAPP_APP_SECRET`.
Toda mensagem sem a assinatura correta é recusada.

**Arquivos e degravação de áudios.** Com `WHATSAPP_ACCESS_TOKEN` (token de acesso da Meta), áudios, fotos e documentos
são baixados logo depois do recebimento e guardados na pasta (até 16 MB), com player de áudio na tela. Com
`TRANSCRICAO_API_KEY`, cada áudio é **degravado** automaticamente em português por um serviço compatível com
`/v1/audio/transcriptions` (padrão: OpenAI, modelo `whisper-1`; `TRANSCRICAO_API_URL` e `TRANSCRICAO_MODELO` permitem
outro provedor). A degravação aparece na Secretária e na pasta do cliente, entra na descrição do compromisso agendado
e serve para sugerir a data. Há o botão "Degravar novamente". O texto é automático e deve ser conferido com o áudio
antes de uso como prova. O áudio é enviado ao provedor de transcrição: avalie o contrato dele quanto à LGPD.

## Importar o backup do Astrea

Descompacte o arquivo `BACKUP_TOTAL_....zip` exportado do Astrea numa pasta **fora do repositório**
(os dados dos clientes nunca devem ir para o Git) e rode:

```bash
npm run importar:astrea -- /caminho/da/pasta
```

Importa usuários, contatos (clientes e demais partes), processos e casos, prazos, audiências, eventos,
tarefas, publicações, históricos e financeiro. Pode ser executado de novo sem duplicar nada.
Usuários importados recebem senha aleatória: o sócio define a senha de cada um na tela Usuários.
Também importa o financeiro (contas, categorias, faturas, lançamentos e honorários). Documentos e timesheets ainda não.

## Testes

```bash
npm test
```
