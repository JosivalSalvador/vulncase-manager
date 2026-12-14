# VulnCase: back-end

API REST do VulnCase, a ferramenta de gestão de achados, riscos e correções da **Trilha 3** do Projeto Integrador (Segurança Aplicada e Privacidade). Ela guarda projetos, ativos, achados de segurança, evidências e o histórico de cada correção, e decide quem pode ver e mudar o quê.

Este README explica como rodar, testar e publicar a API. O resto está na pasta [`docs/`](../docs/):

| Documento | Assunto |
| --- | --- |
| [`arquitetura.md`](../docs/arquitetura.md) | Estrutura do código, modelo de dados e deploy |
| [`api.md`](../docs/api.md) | Todos os endpoints e as permissões de cada um |
| [`seguranca.md`](../docs/seguranca.md) | Decisões de segurança e o motivo de cada uma |
| [`modelagem-de-ameacas.md`](../docs/modelagem-de-ameacas.md) | Modelagem de ameaças (STRIDE) |
| [`revisao-owasp.md`](../docs/revisao-owasp.md) | Revisão pelo OWASP Top 10:2025 |
| [`secure-sdlc.md`](../docs/secure-sdlc.md) | Hooks, CI e auditoria de dependências |
| [`status.md`](../docs/status.md) | Requisitos do enunciado comparados com o que foi entregue |

## Tecnologias

| Parte | Tecnologia |
| --- | --- |
| Linguagem | Node.js 24 e TypeScript em modo estrito, com módulos ES |
| Servidor | Express 5 |
| Banco de dados | MySQL 8.4, acessado com o Prisma 7 |
| Sessões e limite de tentativas | Redis 8 |
| Validação | zod 4 |
| Segurança | bcryptjs, helmet, CORS, csrf-csrf, express-rate-limit com rate-limit-redis e file-type (tipo real do arquivo enviado) |
| Upload | multer |
| Testes | Vitest 5 |

## Como rodar

Você precisa de **Node.js 24** (a versão da CI e do Docker), **Docker com Docker Compose** (para o MySQL e o Redis) e **git**. Os comandos abaixo rodam dentro de `backend/`.

**1. Instale as dependências e crie o `.env`.**

```bash
cd backend
npm ci
cp .env.example .env
```

**2. Edite o `.env`.** Troque as senhas do MySQL (`MYSQL_ROOT_PASSWORD` e `MYSQL_PASSWORD`) e use a mesma senha do app dentro da `DATABASE_URL` (só letras, números e hífen, porque ela vai dentro de uma URL). Gere `SESSION_SECRET` e `CSRF_SECRET` com o comando que está no próprio arquivo: os dois precisam ter 32 caracteres ou mais e ser diferentes entre si.

**3. Suba o MySQL e o Redis.**

```bash
docker compose up -d --wait
```

Os dois ficam publicados só em `127.0.0.1` (MySQL na porta 3306 e Redis na 6379). O compose se recusa a subir se alguma senha do `.env` estiver vazia.

**4. Gere o client do Prisma e aplique as migrations.**

```bash
npx prisma generate
npx prisma migrate deploy
```

O client sai em `src/generated/prisma`, pasta que não vai para o git. Por isso o `prisma generate` é obrigatório depois de clonar o repositório. O Prisma lê as configurações de `prisma7.config.ts` (schema, pasta de migrations e a `DATABASE_URL` do `.env`).

**5. (Opcional) Carregue os dados de demonstração.**

```bash
npm run seed
```

**6. Inicie a API.**

```bash
npm start
```

A API sobe em `http://localhost:3333` e reinicia sozinha quando você salva um arquivo. Para conferir:

```bash
curl http://localhost:3333/health
curl http://localhost:3333/ready
```

O `/health` responde `{"status":"ok"}` se o processo está de pé. O `/ready` só responde 200 se o MySQL e o Redis também estão respondendo; se algum falhar, a resposta é 503.

Para rodar a versão compilada, como na produção, use `npm run build` e depois `npm run start:prod`.

## Variáveis de ambiente

As variáveis são validadas na inicialização com o `envalid`: a API não sobe se alguma estiver errada. O modelo está em [`.env.example`](.env.example).

| Variável | Padrão | Para que serve |
| --- | --- | --- |
| `NODE_ENV` | `development` | `development`, `test` ou `production` |
| `PORT` | `3333` | Porta da API |
| `APP_TIMEZONE` | `America/Manaus` | Fuso (nome IANA) usado para decidir se um achado está vencido. Um fuso inexistente impede a subida |
| `DATABASE_URL` | nenhum | URL do MySQL. É obrigatória |
| `MYSQL_ROOT_PASSWORD`, `MYSQL_USER`, `MYSQL_PASSWORD`, `MYSQL_DATABASE` | nenhum | Lidas só pelo `compose.yaml`, que não sobe sem elas |
| `REDIS_URL` | `redis://localhost:6379` | Redis das sessões e do limite de tentativas. Em produção é obrigatória |
| `CORS_ORIGIN` | `http://localhost:5173` | Única origem aceita, com credenciais: a URL do front. Em produção é obrigatória |
| `SESSION_SECRET` | valor de desenvolvimento embutido | Segredo da sessão. Mínimo de 32 caracteres. Em produção é obrigatório |
| `CSRF_SECRET` | valor de desenvolvimento embutido | Segredo do token CSRF. Mínimo de 32 caracteres e diferente do anterior. Em produção é obrigatório |
| `COOKIE_SECURE` | `false` fora de produção, `true` em produção | Envia os cookies só por HTTPS |
| `TRUST_PROXY` | `0` (desligado) | Quantos proxies existem na frente da API. No Render o número não é documentado e se descobre no primeiro deploy (veja o [`DEPLOY.md`](../DEPLOY.md#passo-4-descobrir-o-trust_proxy)). É sempre um **número**, nunca `true`: com `true` um `X-Forwarded-For` forjado driblaria o limite de tentativas |
| `UPLOAD_DIR` | `uploads` | Pasta onde ficam os arquivos de evidência. Fora do git. Em produção, aponte para o disco persistente |

Os valores de desenvolvimento embutidos no código só valem fora de produção.

## Scripts

| Comando | O que faz |
| --- | --- |
| `npm start` | Sobe a API em modo de desenvolvimento, reiniciando a cada alteração |
| `npm run build` | Compila o TypeScript para `dist/` |
| `npm run start:prod` | Roda a versão compilada (`dist/main.js`) |
| `npm run typecheck` | Confere os tipos, sem gerar arquivos |
| `npm run lint` e `npm run lint:fix` | Roda o ESLint, e corrige o que for possível |
| `npm run format` e `npm run format:check` | Formata com o Prettier, ou só confere |
| `npm run seed` | Carrega os dados de demonstração |
| `npm run test:unit` | Testes unitários (sem banco e sem rede) |
| `npm run test:db` | Sobe o banco e o Redis dos testes de integração |
| `npm run test:integration` | Sobe o banco de testes sozinho e roda os testes de integração |
| `npm test` | Roda todos os testes, com cobertura. Antes, rode `npm run test:db` |

## Estrutura

```
backend/
├── prisma/         schema.prisma e migrations
├── src/
│   ├── main.ts         conecta no Redis, sobe o servidor e cuida do desligamento
│   ├── app.ts          monta o Express e a ordem dos middlewares
│   ├── routes/         junta as rotas de todos os recursos
│   ├── resources/      um módulo por recurso (auth, users, projects, assets, members,
│   │                   findings, evidence, stats, reports, summary, catalog)
│   ├── middlewares/    sessão, CSRF, autenticação, papéis, validação, limite de tentativas
│   ├── lib/            conexões e infraestrutura (prisma, redis, storage, readiness, shutdown)
│   ├── utils/          erros, paginação, datas e variáveis de ambiente
│   ├── seed/           dados de demonstração
│   └── test/           apoio aos testes de integração
├── docker/         script que roda quando o banco é criado (permissões do usuário do app)
├── Dockerfile
├── compose.yaml
└── prisma7.config.ts
```

Cada pasta de `resources/` segue o mesmo padrão: `*.router.ts`, `*.controller.ts`, `*.service.ts`, `*.schema.ts` e `*.types.ts`. O controller só lê a requisição e responde, e a regra de negócio fica no service. O caminho completo de uma requisição está em [`arquitetura.md`](../docs/arquitetura.md).

## Banco de dados e Docker

O `compose.yaml` tem quatro serviços:

| Serviço | Perfil | Para que serve |
| --- | --- | --- |
| `db` | padrão | MySQL 8.4 de desenvolvimento, com os dados no volume `vulncase-db-data` |
| `redis` | padrão | Redis 8 de desenvolvimento |
| `db-test` | `test` | MySQL dos testes de integração, na porta 3307, com os dados em memória |
| `api` | `app` | A API na imagem de produção, com volume para os uploads. Espera o MySQL e o Redis ficarem saudáveis |

No MySQL, o script `docker/mysql-init/01-app-user.sh` deixa o usuário da aplicação (`MYSQL_USER`) só com as permissões de que ela precisa, e só no banco `MYSQL_DATABASE`: ler e gravar dados e mexer nas tabelas (as migrações precisam disso). Ele não cria gatilhos, rotinas nem views, não trava tabelas, não dá permissão a ninguém e não enxerga outro banco. A API nunca usa o `root`. A única exceção é o `prisma migrate dev`, que cria um banco temporário (`prisma_migrate_shadow_db_*`): o usuário tem acesso a bancos com esse nome.

**O script só roda quando o volume do banco é criado.** Se o seu volume é anterior a ele, o usuário continua com todas as permissões. Para aplicar, apague o volume (isso **apaga os dados**; o `npm run seed` recarrega os de demonstração):

```bash
docker compose down -v
docker compose up -d --wait
npx prisma migrate deploy
```

O serviço `api` serve para rodar tudo em container:

```bash
docker compose --profile app up --build
```

Ele espera o MySQL e o Redis ficarem saudáveis, aplica as migrações (`prisma migrate deploy`) e só então sobe a API, em `http://localhost:3333`. As variáveis vêm do `.env`, menos a `DATABASE_URL` e a `REDIS_URL`: dentro do compose o banco se chama `db` e o Redis, `redis`. Para testar por HTTP em `localhost`, deixe `COOKIE_SECURE=false` no `.env`: com `true`, o cookie de sessão não é enviado por HTTP. Os arquivos de evidência ficam no volume `vulncase-uploads`.

No dia a dia, rode a API com `npm start`. Os dois disputam a porta 3333, então não rode os dois ao mesmo tempo.

**A imagem** (`Dockerfile`) tem quatro estágios: build, desenvolvimento, testes e produção. A de produção:

- parte do Node 24 em Alpine e instala só as dependências de produção, mais o CLI do Prisma, para rodar `prisma migrate deploy`;
- leva apenas o código compilado, com dono root e somente leitura para o processo;
- roda com o usuário `node`, sem privilégios de root;
- tem a pasta de uploads como a única pasta que o processo consegue gravar;
- tem `HEALTHCHECK` em `/ready`.

**Desligamento.** Ao receber `SIGTERM` ou `SIGINT` (o que o Docker e o Render mandam a cada parada ou deploy), o `main.ts` para de aceitar conexões, espera as requisições em andamento terminarem e fecha o Redis e o Prisma antes de sair. Se alguma requisição passar de 8 segundos (menos que os 10 s do `docker stop`), as conexões são fechadas à força, e o processo sai com código 1. Um segundo `Ctrl+C` mata o processo na hora.

## Dados de demonstração

O `npm run seed` cria 4 usuários, 3 projetos (**Portal do Aluno**, **App Saúde+** e **Rede da Filial Manaus**) e achados nos vários status e severidades, com histórico, datas antigas (para aparecerem como "parados"), prazos vencidos e evidências de exemplo, que vão para a pasta `UPLOAD_DIR`. A senha de todos é `senhaSegura123`.

| E-mail | Papel |
| --- | --- |
| `admin@vulncase.test` | Administrador |
| `ana@vulncase.test` | Analista |
| `bruno@vulncase.test` | Analista |
| `carla@vulncase.test` | Visualizador |

- Rodar o seed de novo apaga e recria só os projetos desses quatro usuários. Os usuários continuam, e os projetos de qualquer outra pessoa não são tocados.
- O seed **se recusa a rodar com `NODE_ENV=production`**, porque cria usuários com senha conhecida.
- Toda conta criada pelo cadastro começa como analista, e só um administrador muda papéis (`PATCH /users/:userId/role`). Em produção não há seed, então o primeiro administrador é promovido direto no banco.

## Testes

Os testes ficam ao lado do código que testam e são de dois tipos, que o Vitest roda como projetos separados:

- **Unitários** (`*.test.ts`): funções puras, sem banco e sem rede, como os schemas, a tabela de transições de status, a deduplicação, o formato do relatório, o texto do resumo, as datas, o catálogo OWASP e CWE, o tratamento de erros (`errorHandler`), a leitura das variáveis de ambiente e os dados do seed.
- **Integração** (`*.integration.test.ts`): a API inteira, por HTTP, com MySQL e Redis de verdade. Cobrem autenticação, limite de tentativas, permissões e IDOR, transições de status, histórico, validação, evidências, estatísticas, relatório, resumo e catálogo.

Como rodar a integração:

```bash
npm run test:integration
```

O comando sobe o `db-test` e o Redis sozinho. Antes dos testes, o `globalSetup` aplica as migrations no banco de teste, e os arquivos rodam um de cada vez, porque compartilham o mesmo banco e o mesmo Redis. Os testes usam o banco 15 do Redis, longe das sessões de desenvolvimento (banco 0).

Os testes criam e apagam dados, então há uma trava: eles **recusam rodar** num banco cujo nome não tenha `test`. Para usar outro banco ou outro Redis (a CI faz isso), defina `TEST_DATABASE_URL` e `TEST_REDIS_URL`.

O `npm test` roda tudo e mede a cobertura (o relatório vai para `coverage/`). Há um mínimo de cobertura (`thresholds` no `vitest.config.ts`): 90% das instruções, 90% das funções, 90% das linhas e 80% dos ramos. Se ela cair abaixo disso, o comando falha e a CI quebra. Ficam fora do cálculo o código gerado (`src/generated`), o apoio aos testes (`src/test`), os próprios arquivos de teste, as declarações de tipos e os dois pontos de entrada (`main.ts` e `seed/seed.ts`).

A cobertura junta os testes unitários e os de integração, então só vale com tudo rodando: se você pedir `--coverage` rodando só os unitários ou um único arquivo, ela fica abaixo do mínimo e o comando falha.

## Segurança

Em resumo, a API:

- guarda senhas só como hash bcrypt (12 rounds) e responde igual para e-mail inexistente e senha errada;
- usa sessão em cookie `httpOnly`, com `SameSite=Lax`, guardada no Redis, e exige token CSRF em toda requisição que não seja `GET`;
- limita as tentativas de login e de cadastro por IP, com os contadores no Redis, para não zerarem quando a API reinicia;
- valida toda entrada com zod e só deixa chegar ao service os campos esperados;
- confere o acesso ao projeto em toda rota: quem não é membro recebe 404, e só administrador e analista escrevem;
- trata o upload de evidências como entrada hostil: confere o tipo pelo conteúdo, limita o tamanho a 5 MB, gera o nome do arquivo no servidor e só serve o download como anexo.

Cada decisão e o motivo dela estão em [`seguranca.md`](../docs/seguranca.md). Para reportar uma vulnerabilidade, veja o [`SECURITY.md`](../SECURITY.md) da raiz.

## Produção

O planejado é a API no **Render**, com o Redis do Render (Key Value) e um MySQL de um provedor à parte (o Render não oferece MySQL gerenciado), e o front na Vercel, em subdomínios de `josivalsalvador.dev`. Na API:

| Configuração | Valor |
| --- | --- |
| `NODE_ENV` | `production` |
| `CORS_ORIGIN` | A URL pública do front |
| `COOKIE_SECURE` | `true` |
| `TRUST_PROXY` | Um número, descoberto no primeiro deploy |
| `SESSION_SECRET` e `CSRF_SECRET` | Valores novos, de 32 caracteres ou mais, gerados só para a produção |
| `DATABASE_URL` e `REDIS_URL` | O MySQL do provedor escolhido (com `?ssl=true` se ele exigir TLS) e o endereço interno do Key Value |
| Disco persistente | Montado em `/app/uploads`, que é a pasta que a imagem já usa (não precisa definir `UPLOAD_DIR`) |
| Antes de cada versão subir | `prisma migrate deploy` |
| Health check | `/ready` |

O passo a passo completo do deploy, com o que o Render cobra e o que ele não oferece, está no [`DEPLOY.md`](../DEPLOY.md).

## Como contribuir

- As mensagens de commit seguem o Conventional Commits, com o escopo do que mudou: `backend`, `frontend`, `deps`, `ci`, `husky`, `docker`, `docs` ou `prisma`. Exemplo: `feat(backend): adiciona o limite de tentativas no Redis`.
- O Husky roda o lint e a formatação nos arquivos alterados antes de cada commit, confere a mensagem e, antes de cada push, roda o `prisma generate`, a checagem de tipos, o lint, a formatação, o build e os testes unitários.
- A CI roda de novo a qualidade (tipos, lint, formatação e build) e todos os testes, com MySQL e Redis de verdade, além da auditoria de dependências.

Antes de abrir um pull request, vale rodar dentro de `backend/`:

```bash
npm run typecheck && npm run lint && npm run format:check && npm test
```

Cada etapa da esteira e o motivo dela estão em [`secure-sdlc.md`](../docs/secure-sdlc.md).