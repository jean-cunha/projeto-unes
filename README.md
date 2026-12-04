# UNES — Site + Área do Aluno + App Android

```
unes-main/                    ← seu projeto do Eclipse (o mesmo do desktop) + o que foi adicionado
  src/module-info.java        ← +1 linha: requires jdk.httpserver;
  src/br/com/unes/api/        ← NOVO: API do portal (Java puro, sem Spring)
      ServidorApi.java        ←   servidor HTTP + rotas  (é essa que você roda)
      PortalAlunoDAO.java     ←   consultas do aluno (somente leitura)
      Token.java              ←   token de sessão assinado (HMAC-SHA256)
      Json.java               ←   gerador/leitor de JSON simples
  web/                        ← NOVO: o site (HTML/CSS/JS + fonte Nunito local)
      index.html              ←   site institucional da UNES
      login.html              ←   login da Área do Aluno
      aluno.html + js/aluno.js←   painel do aluno
  banco/dados_teste_portal.sql← NOVO: dados de teste (opcional)

unes-app/                     ← NOVO: app Android (abrir no Android Studio)
```

## Como as peças conversam

```
 Desktop Swing (secretaria/professor) ──JDBC──┐
                                              ├──> MySQL "unes"
 Site (navegador) ──HTTP/JSON──> ServidorApi ─┘
 App Android ─────HTTP/JSON──────────┘
```

O site e o app **não** acessam o MySQL direto: passam pela API (RNF03/RNF04 do plano de requisitos).
A API usa a mesma `Conexao`, o mesmo `UsuarioDAO` e o mesmo `SenhaUtil` (PBKDF2) do desktop.
Então **o aluno entra com o mesmo usuário/senha cadastrados no desktop**, e a senha que ele troca no portal continua valendo no desktop.

---

## 1. Rodar o site no seu PC (Eclipse)

1. Copie para o seu projeto: a pasta `src/br/com/unes/api`, a pasta `web`, a pasta `banco` e o `module-info.java`.
   (Ou use direto a pasta `unes-main` deste pacote: ela é o seu projeto do GitHub com os arquivos novos.)
2. **Dados de teste (opcional):** no MySQL Workbench, abra e execute `banco/dados_teste_portal.sql`.
   Ele não apaga nada e pode rodar mais de uma vez. Cria os logins:
   - `2026001` / `unes2026` → Ana Beatriz Rocha
   - `2026002` / `unes2026` → Bruno Lima Carvalho
3. No Eclipse: botão direito em `ServidorApi.java` → **Run As → Java Application**.
   O console mostra: `UNES rodando em http://localhost:8080`
4. Abra **http://localhost:8080** no navegador.

> Se aparecer erro de módulo `jdk.httpserver`, confira se o `module-info.java` tem a linha `requires jdk.httpserver;`.
> Se a página abrir em branco/404, confira se a pasta `web` está na **raiz do projeto** (do lado de `src` e `lib`).

Para criar logins de alunos de verdade: use a tela de **Usuários** do desktop, com perfil `ALUNO` e vínculo com o aluno.

## 2. Rodar o app Android

1. Deixe a API rodando (passo 1.3).
2. Android Studio → **Open** → pasta `unes-app`. Espere o Gradle sincronizar (precisa de internet na primeira vez).
   Se ele oferecer atualizar o plugin do Android (AGP), pode aceitar.
3. Rode no **emulador**: o app já vem apontando para `http://10.0.2.2:8080` (é o "localhost" do PC visto pelo emulador).
4. **Celular de verdade:** PC e celular no mesmo Wi-Fi. Na tela de login, toque em *Configurar servidor* e digite
   `http://IP-DO-SEU-PC:8080` (veja o IP com `ipconfig` no Windows). Se não conectar, libere a porta 8080 no Firewall do Windows.

## Identidade visual

- Logo, fachada e plantas: tiradas do **"Faculdade UNES 2026.docx"** (pasta *Faculdade UNES – Projeto de Redes* do Drive), em `web/img/`.
- Cores da própria logo: marinho `#1f2e5e` e lavanda `#6279b5`.
- Fonte: **Nunito**, que é parecida com a letra da logo. Ela fica na pasta `web/fontes/`, então o site funciona sem internet.
- O pino de circuito (linha com uma argola na ponta) que aparece nos títulos e na faixa do portal vem do escudo da logo.
- O app usa a mesma logo, as mesmas cores e a mesma fonte. Ele pede **Android 8.0 ou mais novo** (minSdk 26, por causa da fonte).

## 3. Rotas da API (para explicar na apresentação)

| Método | Rota | O que faz |
|---|---|---|
| GET  | `/api/status` | Testa API e banco |
| GET  | `/api/cursos` | Cursos ativos (público, usado no site) |
| POST | `/api/login` | `{login, senha}` → `{token, nome}` — só perfil ALUNO |
| GET  | `/api/aluno/painel` | Dados + disciplinas em curso (com notas) + histórico |
| GET  | `/api/aluno/matriculas/{id}` | Detalhe: notas por avaliação e chamada aula a aula |
| POST | `/api/aluno/senha` | `{senhaAtual, senhaNova}` |

As rotas `/api/aluno/*` exigem o cabeçalho `Authorization: Bearer <token>`.

## 4. Segurança (o que já foi testado)

- **RN07:** o `alunoId` vem do token, nunca da URL. Testado: a Ana tentando abrir a matrícula do Bruno recebe 404.
- Token **assinado** (HMAC). Testado: um token alterado na mão é recusado (401). Ele vence em 8 horas.
- Senha conferida com PBKDF2 (mesmo `SenhaUtil` do desktop). A mensagem de erro é genérica, para não revelar se o usuário existe.
- **Força bruta:** depois de 5 senhas erradas, o login fica bloqueado por 5 minutos.
- **RF17:** login, falha de login e troca de senha gravam na tabela `auditoria`.
- **LGPD:** o portal não devolve CPF, RG nem dados de saúde.
- Banco fora do ar: a API responde com uma mensagem clara (503) e volta a funcionar sozinha quando o banco volta (RNF06).
- O servidor de arquivos bloqueia `../` (não dá para baixar o código-fonte pelo navegador).

## 5. Regras de cálculo (confirmar com o professor)

- **Média parcial = soma das notas lançadas, limitada a 10.** É a mesma regra do `MatriculaController.recalcularMedia` do desktop.
  Só funciona se os **valores máximos das avaliações de cada turma somarem 10** (ex.: 4 + 3 + 3).
  Se o professor cadastrar AV1 valendo 10 e AV2 valendo 10, a soma passa de 10 e a média fica errada.
  Se o critério dele for média aritmética, a mudança tem que ser feita no desktop **e** no `PortalAlunoDAO`, no mesmo lugar.
- **Frequência = presenças ÷ aulas registradas.** Disciplinas encerradas (APROVADO/REPROVADO) mostram a média e a frequência gravadas na matrícula.
- Alerta de frequência quando ela fica abaixo da `frequencia_minima` da turma (padrão 75%).

## 6. Publicar online (próximo passo, se o professor pedir)

Hoje o banco é `localhost` com `root/123456` (no `Conexao.java`). Para o site ficar na internet, você precisa de:
1. um **MySQL online**, que o desktop e a API acessem ao mesmo tempo;
2. a API rodando num servidor com Java 21;
3. mudar a URL, o usuário e a senha no `Conexao.java`. O ideal é ler esses dados de variáveis de ambiente, em vez de deixar a senha escrita no código.

A API lê a porta da variável `PORT` e o segredo do token de `UNES_TOKEN_SEGREDO` (mínimo de 32 caracteres), que é o padrão de serviços como o Railway.
O InfinityFree **não serve**: ele só roda PHP e não deixa o desktop acessar o banco dele.


---

## Versão online (pasta `portal/`): Node.js + Supabase + Vercel

A pasta `portal/` é a versão publicada na internet. Ela tem o mesmo site e as mesmas regras da API Java
(RN07, LGPD, bloqueio de tentativas, auditoria), mas escrita em Node.js para rodar na Vercel e usando
PostgreSQL (Supabase). O app desktop em Java continua usando o MySQL local.

- `portal/public/`: o site (igual ao `unes-main/web`).
- `portal/api/[...rota].js` e `portal/lib/`: a API.
- `portal/banco/schema.sql` e `dados_teste.sql`: esquema e dados de teste em PostgreSQL.

Variáveis de ambiente na Vercel: `DATABASE_URL` (string de conexão do Supabase, pooler porta 6543) e
`UNES_TOKEN_SEGREDO` (texto aleatório com 32 caracteres ou mais).

Criar as tabelas no Supabase (uma vez):

    cd portal && npm install
    DATABASE_URL="postgresql://..." npm run db:init

Testar na sua máquina com um PostgreSQL local:

    DATABASE_URL="postgresql://postgres:senha@localhost:5432/unes" PGSSL=disable \
    UNES_TOKEN_SEGREDO="um-segredo-com-pelo-menos-32-caracteres" npm run dev
