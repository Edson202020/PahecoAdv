# Implantação do sistema · passo a passo

## 1. Qual caminho escolher

| | **Nuvem** (Vercel + Supabase) | **Rede local** (servidor no escritório) |
|---|---|---|
| Onde ficam os dados | Datacenter em São Paulo (região escolhida) | No computador servidor do escritório |
| Acesso fora do escritório | Sim, de qualquer lugar | Só com VPN (item 5) |
| Custo | Planos gratuitos para começar; pagos conforme uso | Um computador sempre ligado |
| Manutenção | Mínima (atualizações automáticas) | Do escritório (energia, disco, cópias) |
| HTTPS (cadeado) | Automático | Não, só rede interna (item 4.6) |

**Sincronização entre usuários:** nos dois casos existe **um único banco de dados central**.
Todos os usuários (sócio, advogados, secretaria, financeiro) trabalham nele ao mesmo tempo, e o que um grava
aparece para os demais ao abrir ou recarregar a tela. Não há cópia em cada computador para sincronizar.

**Importante:** use **um caminho só**. Se a nuvem e o servidor local funcionarem ao mesmo tempo, serão dois
sistemas separados, sem sincronização entre eles. Para mudar de um para o outro, use o backup (item 6).

## 2. Nuvem: Supabase (banco de dados)

1. Crie a conta em supabase.com e **ative a verificação em duas etapas** (Account → Security).
2. *New project*: escolha **Region: South America (São Paulo)** e uma senha forte para o banco. Guarde a senha.
3. **Desligue a Data API**: em *Project Settings → Data API*, desative a opção (o sistema não usa,
   e desligar evita que as tabelas fiquem expostas pela API do Supabase).
4. Em *Connect* (botão no topo), copie:
   - **Transaction pooler** (porta 6543) → será a `DATABASE_URL`. Acrescente no fim: `?pgbouncer=true`
   - **Direct connection** (porta 5432) → será a `DIRECT_URL`
   - Troque `[YOUR-PASSWORD]` pela senha do passo 2 nas duas.
5. Recomendado: crie um **segundo projeto** (ex.: "gestao-teste") para as versões de teste da Vercel,
   para que testes nunca alterem os dados reais.

## 3. Nuvem: Vercel (sistema)

1. Em vercel.com, **troque a senha e ative a verificação em duas etapas** (Settings → Authentication).
2. *Add New → Project* → importe o repositório `edson202020/pahecoadv` do GitHub.
3. Em *Settings → Environment Variables*, cadastre:

   | Variável | Production | Preview (testes) |
   |---|---|---|
   | `DATABASE_URL` | banco real (porta 6543 + `?pgbouncer=true`) | banco de teste |
   | `DIRECT_URL` | banco real (porta 5432) | banco de teste |
   | `NEXTAUTH_SECRET` | gerar¹ | gerar outro¹ |
   | `NEXTAUTH_URL` | endereço final, ex.: `https://gestao.pachecos.adv.br` | deixar vazio |
   | `ADMIN_NOME`, `ADMIN_EMAIL`, `ADMIN_SENHA` | seus dados (senha com 10+ caracteres) | dados de teste |
   | `CRON_SECRET` | gerar¹ | opcional |
   | `DATAJUD_API_KEY`, `AASP_API_KEY` | se tiver | opcional |

   ¹ Para gerar um segredo: em qualquer computador com Git Bash ou Linux, `openssl rand -base64 32`.
   Ou use um gerador de senhas com 40 caracteres.
4. *Deployments* → no último item, **Redeploy**. Se falhar, abra o item → **Build Logs**: a primeira
   mensagem "CONFIGURAÇÃO INCOMPLETA" diz exatamente qual variável falta.
5. Acesse o endereço, entre com `ADMIN_EMAIL`/`ADMIN_SENHA` e, depois do primeiro login,
   **apague `ADMIN_SENHA` da Vercel**.
6. Cadastre a equipe na tela **Usuários** (cada pessoa com seu login e perfil).
7. Opcional: *Settings → Domains* para usar um domínio próprio (o cadeado HTTPS é automático).

O sistema já está configurado para rodar na região `gru1` (São Paulo) da Vercel.

## 4. Rede local: servidor no escritório

### 4.1 O que é necessário
- Um computador que fique **sempre ligado** (Windows 10/11, Linux ou Mac), com 8 GB de RAM ou mais e disco SSD.
- **IP fixo** na rede (configure no roteador uma "reserva de DHCP" para esse computador). Ex.: `192.168.0.10`.
- Nobreak, se possível.

### 4.2 Instalar o Docker
- Windows/Mac: instale o **Docker Desktop** (docker.com) e marque "iniciar com o sistema".
- Linux: instale o Docker Engine pelo site oficial do Docker.

### 4.3 Baixar o sistema
- Instale o Git e rode: `git clone https://github.com/edson202020/pahecoadv.git`
  (ou, no GitHub, *Code → Download ZIP* e descompacte).

### 4.4 Configurar
1. Na pasta do sistema, copie `implantacao/env.rede-local` para um arquivo chamado `.env`.
2. Preencha:
   - `SENHA_BANCO`: senha longa inventada (só o sistema usa).
   - `NEXTAUTH_URL`: `http://192.168.0.10:3000` (o IP fixo do passo 4.1).
   - `NEXTAUTH_SECRET`: segredo gerado (ver nota ¹ do item 3).
   - `ADMIN_NOME`, `ADMIN_EMAIL`, `ADMIN_SENHA`: o primeiro usuário (sócio).

### 4.5 Ligar
Na pasta do sistema, abra o terminal (Windows: PowerShell) e rode:

```
docker compose up -d --build
```

A primeira vez leva alguns minutos. Isso liga quatro partes, que voltam sozinhas se o computador reiniciar:
- **banco**: PostgreSQL, sem acesso pela rede (só o sistema conversa com ele);
- **sistema**: a aplicação, na porta 3000;
- **rotinas**: em dias úteis, busca andamentos do DataJud (6h) e publicações do DJEN, inclusive STJ, e da AASP às 6h, 11h e 15h;
- **backup**: cópia diária do banco na pasta `backups/` (mantém 30 dias).

### 4.6 Acessar
- Em qualquer computador da rede: abra o navegador em `http://192.168.0.10:3000`
  (**sempre o mesmo endereço** que está em `NEXTAUTH_URL`).
- Se não abrir, libere a porta 3000 no firewall do servidor (Windows: *Firewall do Windows Defender →
  Regras de entrada → Nova regra → Porta TCP 3000 → Perfil Particular/Domínio*).
- Entre com o sócio, cadastre a equipe em **Usuários**, depois apague `ADMIN_SENHA` do `.env`.
- O Wi-Fi de visitantes deve ser separado da rede do escritório.

### 4.7 Atualizar o sistema
```
git pull
docker compose up -d --build
```

### 4.8 Desligar / ver mensagens
```
docker compose stop          # desliga (os dados ficam)
docker compose logs sistema  # mensagens do sistema
```
Nunca use `docker compose down -v`: o `-v` **apaga o banco de dados**.

## 5. Acesso de fora do escritório (servidor local)

**Não abra a porta 3000 no roteador.** Para acessar de casa ou do fórum, use uma VPN, por exemplo o
**Tailscale** (gratuito para poucos usuários): instale no servidor e nos notebooks/celulares autorizados.
Cada aparelho recebe um endereço privado; nenhum dado fica exposto na internet.

## 6. Cópias de segurança e mudança de servidor

- **Copie a pasta `backups/` para fora do servidor** pelo menos uma vez por semana (HD externo guardado em outro
  local, ou Google Drive/OneDrive do escritório). Backup que fica só no mesmo computador não protege contra
  defeito no disco, furto ou ransomware.
- **Restaurar** um backup no servidor local:
  ```
  docker compose exec -T banco pg_restore -U gestao -d gestao --clean --if-exists < backups/gestao-AAAA-MM-DD.dump
  ```
- **Levar do servidor local para a nuvem** (Supabase), num computador com PostgreSQL instalado:
  ```
  pg_restore -d "COLE_AQUI_A_DIRECT_URL" --no-owner --clean --if-exists backups/gestao-AAAA-MM-DD.dump
  ```
- Na nuvem, o Supabase faz cópias diárias nos planos pagos; no gratuito, faça cópias manuais periódicas.

## 7. WhatsApp da secretária assistente

1. A Meta só entrega mensagens a um endereço **público com HTTPS**. Na nuvem (Vercel) isso já existe. No servidor local,
   é preciso publicar só o endereço `/api/whatsapp` (por exemplo, com um túnel seguro) ou manter esta parte na nuvem.
2. Em developers.facebook.com, crie um app do tipo **Business** e adicione o produto **WhatsApp**, com o número do escritório.
3. Invente um token (ex.: 30 letras e números) e cadastre-o em `WHATSAPP_VERIFY_TOKEN`.
4. Em *WhatsApp > Configuração > Webhook*: URL `https://SEU-ENDEREÇO/api/whatsapp`, o mesmo token, e assine **messages**.
5. Em *Configurações do app > Básico*, copie a **Chave secreta do app** para `WHATSAPP_APP_SECRET`.
6. Para guardar áudios, fotos e documentos: crie um **token de acesso permanente** (usuário do sistema, no Gerenciador
   de Negócios da Meta, com permissão do WhatsApp) e cadastre em `WHATSAPP_ACCESS_TOKEN`.
7. Para **degravar áudios**: contrate um serviço de transcrição compatível (por exemplo, a API da OpenAI) e cadastre a
   chave em `TRANSCRICAO_API_KEY`.
8. Cadastre o **telefone de cada cliente**: é por ele que a mensagem cai na pasta certa.
9. Envie uma mensagem de texto e um áudio de teste e confira a tela **Secretária (WhatsApp)**.

## 6A. Módulos e termo de responsabilidade

1. No primeiro acesso, o sócio abre **Configuração do escritório**, marca os módulos que o escritório usa e aceita o termo
   de responsabilidade. Partes e clientes, Agenda, Financeiro e Secretária IA são fixos; Publicações acompanha Processos.
2. Em **Usuários**, ao cadastrar ou alterar alguém, marque os módulos daquela pessoa (dentre os do escritório) e aceite o
   termo. O sócio sempre vê todos os módulos do escritório.
3. Ao cadastrar um processo, o responsável passa a ter Processos e Publicações automaticamente.
4. Na mesma tela de Configuração do escritório:
   - **Duplo comando nas exclusões**: marque para quais itens (publicações, processos, casos do consultivo) a exclusão
     exige a caixa de ciência e a digitação de EXCLUIR. Recomendado deixar todos marcados.
   - **Identidade visual**: clique no quadro do cabeçalho e cole a imagem do timbrado (Ctrl+V), ou use "Escolher
     arquivo"; faça o mesmo com o rodapé, se houver. Marque as cores e escolha os tons; cores claras demais para texto
     branco são recusadas. Imagens grandes são reduzidas automaticamente antes do envio.
5. Em **Usuários**, cada advogado pode ter timbrado e cores próprios (no cadastro ou em "Timbrado e cores"); o que ficar
   em branco segue o do escritório.

## 6B. Modelos de documentos

1. Abra **Documentos** e clique em **Instalar modelos padrão**. Só entram os que faltam; modelos já editados não são
   alterados.
2. Para conferir um modelo, use **Exemplo em Word** (sai preenchido com dados fictícios) ou a prévia na própria tela.
   Cada modelo padrão mostra as referências legais com link: confira o texto da lei antes do primeiro uso.
3. Para gerar: escolha o modelo, o cliente e, se o modelo pedir, o processo ou o caso do consultivo; preencha os campos
   extras (valor dos honorários, representante da empresa etc.) e clique em **Baixar em Word**. O timbrado sai no
   documento. Na página do caso do consultivo há o atalho "Gerar documento".
4. Para cadastrar um modelo próprio: **Cadastrar modelo**. Digite o texto usando os campos da lista ao lado (ex.:
   `{{cliente.nome}}`) ou use **Buscar documento na pasta ou na nuvem**:
   - **Pasta**: escolha um arquivo .docx ou .txt do computador (vale também a pasta sincronizada do Google Drive,
     OneDrive ou Dropbox). Arquivos .doc antigos e PDF devem ser salvos antes como .docx no Word.
   - **Nuvem**: cole o link do Google Docs, Google Drive, OneDrive, SharePoint ou Dropbox. O compartilhamento precisa
     estar como **"qualquer pessoa com o link"**. Limite de 5 MB.
   Depois de importar, troque nomes e dados do texto pelos campos entre chaves. Um campo novo (ex.:
   `{{contrato.prazo}}`) vira pergunta na hora de gerar.

## 7A. Agentes especialistas (IA)

1. Gere a chave mestra: `openssl rand -base64 32` e cadastre em `CHAVE_CRIPTOGRAFIA` (Vercel: *Settings → Environment
   Variables*; servidor local: arquivo `.env`). Ela cifra as chaves de API guardadas no banco. Guarde uma cópia em local
   seguro: se ela mudar, as chaves de API terão de ser cadastradas de novo.
2. Gere a chave de API de cada sistema que for usar (é a conta de API, cobrada por uso, separada das assinaturas
   Claude Pro, ChatGPT Plus ou Gemini Advanced):
   - **Claude**: console.anthropic.com;
   - **ChatGPT**: platform.openai.com;
   - **Gemini**: Google AI Studio;
   - **outros** (DeepSeek, Mistral, Groq, Ollama no servidor do escritório etc.): endereço da API no formato OpenAI.
3. No sistema, em **Agentes especialistas → Sistemas de IA**, clique em *Conectar*. O sócio pode vincular ao
   **escritório** (todos usam); cada advogado pode vincular ao **próprio login** (só ele usa). Clique em *Testar*.
   Alternativa: a variável `ANTHROPIC_API_KEY` cria a conexão "Claude do escritório (servidor)".
   **NotebookLM**: escolha "NotebookLM (Google)" e informe o link (não usa chave). Ele não tem API pública de consulta;
   em cada pasta, vincule o caderno com os documentos e use "Preparar para o NotebookLM" para copiar as instruções do
   agente e colar no chat do caderno.
4. Em **Agentes especialistas**, cadastre os **padrões de redação**: o do escritório (sócio) e o seu, para todos os
   agentes ou para cada um.
5. Abra um processo ou caso consultivo, marque as áreas do **núcleo** de agentes na lista com rolagem (há um filtro no topo) e salve. Faça uma consulta
   de teste. A reunião do núcleo pode levar alguns minutos (na Vercel, o plano precisa permitir funções de até 300 s).
6. No Claude, se o modelo recusar uma consulta, a Anthropic tenta automaticamente os modelos de reserva dela.

## 8. Segurança e LGPD

- Cada pessoa com **login próprio** e o perfil certo (o sistema registra quem fez cada alteração na auditoria).
- Senhas fortes; verificação em duas etapas em Vercel, Supabase e GitHub.
- Repositório do GitHub **privado** (hoje ele está **público**: no GitHub, *Settings → General → Danger Zone →
  Change visibility → Private*). Nunca coloque senhas ou chaves em arquivos do repositório (o `.env` já é ignorado).
- Desligar usuários que saírem do escritório na tela **Usuários**.
- Agentes especialistas: o pedido e, se a caixa ficar marcada, os dados cadastrados da pasta (sem CPF, RG, endereço
  ou contatos) são enviados ao **sistema de IA escolhido** (Anthropic, OpenAI, Google ou outro) para gerar a resposta; cada um tem
  a sua política de dados, que deve ser conferida antes de conectar. Informe isso no contrato ou na política de
  privacidade do escritório e desmarque "Incluir os dados da pasta" quando não forem necessários. Todo texto gerado é
  rascunho: confira leis e julgados nos links antes de usar.
