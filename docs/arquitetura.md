# Arquitetura

O VulnCase tem duas partes no mesmo repositório: uma API REST em Node.js com TypeScript (`backend/`) e uma aplicação web em React (`frontend/`). Este documento explica como cada parte foi organizada, como uma requisição percorre o código, como os dados são modelados e onde cada peça roda.

## Visão geral

```
Navegador
  ├── baixa a aplicação ───────> Front-end: SPA em React, na Vercel
  └── chama a API, com cookie ─> API: Express 5, no Render
                                   ├── MySQL 8.4, via Prisma 7
                                   ├── Redis: sessões e limite de tentativas
                                   └── disco persistente: arquivos de evidência
```

- O **front-end** é um conjunto de arquivos estáticos. Não tem servidor nem banco próprios: todo dado vem da API, chamada pelo navegador.
- A **API** concentra as regras de negócio e todas as decisões de acesso. O front esconde o que o usuário não pode fazer, mas quem permite ou bloqueia é sempre a API.
- O **Prisma** faz o acesso ao MySQL. O client é gerado a partir do `schema.prisma` em `backend/src/generated/prisma`, pasta que não vai para o git, então é preciso rodar `npx prisma generate` depois de clonar.
- O **Redis** guarda as sessões e os contadores do limite de tentativas, que assim sobrevivem a um reinício da API.
- Os **arquivos de evidência** ficam em disco. O banco guarda só os metadados (nome original, tipo, tamanho) e o nome gerado pelo servidor.
- Front e API ficam em subdomínios de `josivalsalvador.dev`. São origens diferentes, mas o mesmo *site*, e é isso que faz o navegador enviar o cookie de sessão (`SameSite=Lax`) nas chamadas do front para a API.
- No desenvolvimento, o front roda em `http://localhost:5173` e a API em `http://localhost:3333`.

## Estrutura do repositório

```
vulncase-manager/
├── backend/        API REST
├── frontend/       aplicação web
├── docs/           documentação
├── .github/        workflows de CI e de segurança, Dependabot
├── .husky/         hooks do Git (pre-commit, commit-msg, pre-push)
├── package.json    ferramentas da raiz: Husky, lint-staged e commitlint
└── SECURITY.md     como reportar vulnerabilidades
```

Back e front são projetos independentes, cada um com o seu `package.json`, as suas dependências e os seus scripts. A raiz guarda só o que vale para o repositório inteiro: os hooks do Git e a validação das mensagens de commit.

## Back-end

O back usa módulos ES (`"type": "module"`), por isso os imports terminam em `.js`.

### Estrutura de pastas

```
backend/src/
├── main.ts         conecta no Redis, sobe o servidor e cuida do desligamento
├── app.ts          monta o Express e a ordem dos middlewares globais
├── routes/         junta as rotas de todos os recursos
├── resources/      um módulo por recurso do sistema
│   ├── auth/
│   ├── users/
│   ├── projects/
│   ├── assets/
│   ├── members/
│   ├── findings/
│   ├── evidence/
│   ├── stats/
│   ├── reports/
│   ├── summary/
│   └── catalog/
├── middlewares/    peças reutilizáveis, aplicadas nas rotas
├── lib/            conexões e infraestrutura (prisma, redis, storage)
├── utils/          funções de apoio (erros, paginação, datas, env)
├── seed/           dados de demonstração
├── test/           apoio aos testes de integração
└── types/          extensões dos tipos do Express e da sessão
```

### Como cada recurso é organizado

Cada pasta em `resources/` segue o mesmo padrão, o que facilita achar as coisas:

| Arquivo | Responsabilidade |
| --- | --- |
| `*.router.ts` | Define as rotas e a ordem dos middlewares de cada uma |
| `*.controller.ts` | Lê a requisição, chama o service e devolve a resposta. Não tem regra de negócio |
| `*.service.ts` | Regras de negócio e acesso ao banco com Prisma |
| `*.schema.ts` | Regras de validação da entrada, escritas com zod |
| `*.types.ts` | Tipos do TypeScript, derivados dos schemas |

Alguns recursos têm arquivos extras para isolar uma regra específica:

- `findings.transitions.ts`: a tabela de mudanças de status permitidas, separada do service para ficar fácil de ler e de testar.
- `findings.duplicates.ts`: as regras de deduplicação, em funções puras, sem acesso ao banco.
- `evidence.detect.ts` e `evidence.upload.ts`: detecção do tipo real do arquivo e configuração do multer.
- `reports.format.ts`: montagem do relatório em CSV e em Markdown.
- `summary.template.ts`: montagem do texto do resumo automático.
- `catalog.data.ts`: os dados do catálogo OWASP e CWE, guardados no código e não no banco, já que são dados de referência que quase não mudam.

Os testes ficam ao lado do código que testam: `*.test.ts` para os unitários e `*.integration.test.ts` para os de integração (veja [Testes](#testes)).

### Como uma requisição percorre o código

Antes dos middlewares, o `app.ts` configura o `trust proxy` pela variável `TRUST_PROXY`. Em produção a API fica atrás do proxy do Render, e é essa configuração que faz o Express enxergar o IP real do cliente (usado no limite de tentativas) e reconhecer que a conexão original era HTTPS (exigido pelo cookie `secure`). No desenvolvimento ela fica desligada.

Os middlewares globais rodam sempre, nesta ordem: helmet (cabeçalhos de segurança), CORS, leitura do JSON (limite de 100 KB), log com morgan, cookies, sessão e proteção CSRF. Depois vêm as rotas, o tratador de rota inexistente (404) e, por último, o tratador de erros. O limite de tentativas não é global: fica só nas rotas de login e de cadastro, com os contadores no Redis.

Para ver o caminho completo, o exemplo de `PATCH /projects/:projectId/findings/:findingId/status` (mudar o status de um achado):

1. **Middlewares globais:** sessão carregada do Redis e token CSRF conferido.
2. **`requireAuth`:** confirma que há um usuário logado e carrega os dados dele.
3. **Validação dos parâmetros:** o `projectId` precisa ser um UUID válido.
4. **`requireProjectAccess`:** o usuário precisa ser membro do projeto (ou administrador). Se não for, recebe 404, como se o projeto não existisse.
5. **Validação dos parâmetros do achado e `requireRole`:** só administrador e analista escrevem. Visualizador é barrado aqui.
6. **Validação do corpo:** o novo status precisa ser um dos valores válidos.
7. **Controller:** repassa os dados ao service.
8. **Service:** busca o achado dentro do projeto, confere se a transição é permitida, atualiza o status e grava o histórico numa única transação.
9. **Resposta:** o achado atualizado volta em JSON.

Se qualquer etapa falhar, ela lança um erro. O Express 5 encaminha erros de funções assíncronas automaticamente, então os controllers, em geral, não precisam de `try/catch`. O tratador de erros do `middlewares/errorHandler.ts` converte cada tipo de erro numa resposta padronizada:

- erro de negócio (`AppError`) vira o status escolhido por quem lançou (401, 403, 404, 409, 422, 429...)
- erro de validação do zod vira 400, com o campo e a mensagem de cada problema
- token CSRF inválido vira 403
- problemas de upload (arquivo grande demais, campo errado) viram 413 ou 400
- registro inexistente no Prisma vira 404
- qualquer outro erro vira 500, com a mensagem genérica na resposta e o detalhe só no log

O formato de erro é sempre `{ "error": "mensagem", "details": [...] }`, sendo `details` opcional.

#### Detalhes de implementação

- O middleware `validate` substitui `req.body` e `req.params` pelos dados já validados. Como o zod descarta campos desconhecidos, isso também evita que o cliente grave campos que não deveria, como o status ou o autor de um achado.
- No Express 5 o `req.query` é somente leitura, então o `validate` redefine essa propriedade em vez de atribuir.
- As rotas são aninhadas e usam `mergeParams`, para que os routers de dentro enxerguem os parâmetros definidos nos de fora: o `:projectId` do router de projetos e o `:findingId` do router de achados.
- Listagens usam paginação padronizada: `page` e `pageSize` (padrão 10, máximo 100) e resposta no formato `{ data, meta }`.

### Mapa de rotas

| Prefixo | Recurso |
| --- | --- |
| `/health` e `/ready` | Saúde da API: o processo de pé, e o banco e o Redis respondendo |
| `/csrf-token` | Obtenção do token CSRF |
| `/auth` | Cadastro, login, logout e usuário logado |
| `/users` | Usuários e papéis (só administrador) |
| `/projects` | Projetos |
| `/projects/:projectId/assets` | Ativos do projeto |
| `/projects/:projectId/members` | Membros do projeto |
| `/projects/:projectId/findings` | Achados do projeto, possíveis duplicatas, mudança de status e histórico |
| `/projects/:projectId/findings/:findingId/evidence` | Evidências do achado |
| `/projects/:projectId/stats` | Números do projeto |
| `/projects/:projectId/report` | Relatório do projeto, em CSV ou Markdown |
| `/projects/:projectId/summary` | Resumo automático do projeto |
| `/stats` | Visão geral de todos os projetos do usuário |
| `/catalog` | Catálogo OWASP e CWE |

A lista completa de endpoints e permissões fica em [`api.md`](api.md).

## Modelo de dados

```mermaid
erDiagram
    User ||--o{ Project : "é dono de"
    User ||--o{ ProjectMember : "participa"
    Project ||--o{ ProjectMember : "tem"
    Project ||--o{ Asset : "possui"
    Project ||--o{ Finding : "possui"
    Asset |o--o{ Finding : "afetado por"
    User ||--o{ Finding : "registra"
    User |o--o{ Finding : "é responsável por"
    Finding ||--o{ Evidence : "tem"
    Finding ||--o{ StatusHistory : "registra"
    User ||--o{ Evidence : "envia"
    User ||--o{ StatusHistory : "altera"
```

| Modelo | Campos principais | Observações |
| --- | --- | --- |
| `User` | e-mail (único), nome, senha, papel | A senha guarda só o hash. Papéis: administrador, analista e visualizador |
| `Project` | nome, descrição, dono | O criador vira dono e primeiro membro |
| `ProjectMember` | projeto e usuário | Chave composta. Define quem enxerga o projeto |
| `Asset` | nome, tipo, identificador | Tipos: web, mobile, rede e código |
| `Finding` | título, descrição, severidade, status, correção proposta, OWASP, CWE, CVE, prazo | Ativo e responsável são opcionais. Guarda também quem registrou e, se arquivado, quando, por quem e por quê |
| `Evidence` | nome gerado, nome original, tipo, tamanho | Pertence a um achado e guarda quem enviou |
| `StatusHistory` | ação, status anterior, novo status, justificativa, quem mudou | O status anterior é nulo no registro de criação. A ação separa mudança de status, arquivamento e restauração |

Os identificadores são UUIDs. Há índices nas consultas mais comuns (achados por projeto e status, por projeto e severidade, por responsável e por ativo).

### O que acontece quando algo é excluído

- Excluir um **projeto** apaga em cascata membros, ativos, achados, evidências e histórico.
- Um **achado** normalmente não é excluído, e sim **arquivado**: ele sai das listas, do painel e do relatório, mas o registro, o histórico e as evidências ficam, e dá para restaurar. Num sistema de gestão de vulnerabilidades, apagar um achado apagaria também a prova de que o problema existiu e do que foi decidido sobre ele. Excluir de vez (com evidências e histórico) fica só para o administrador.
- Excluir um **ativo** não apaga os achados dele, que apenas ficam sem ativo.
- Quando um **membro** sai do projeto, os achados sob responsabilidade dele ficam sem responsável.
- Como o banco só remove os registros, o código também apaga do disco os arquivos das evidências quando um achado ou projeto é excluído.

## Ciclo de vida de um achado

Todo achado nasce como `OPEN` e só muda de status pelo endpoint próprio, que valida a transição e grava o histórico. A edição comum do achado não altera o status.

Fechar um achado sem corrigir (`ACCEPTED_RISK` ou `FALSE_POSITIVE`) e desfazer um fechamento (voltar de `FIXED`, `VERIFIED`, `ACCEPTED_RISK` ou `FALSE_POSITIVE` para `OPEN` ou `IN_PROGRESS`) exigem uma justificativa, que fica gravada no histórico junto da mudança. São as decisões que alguém vai querer entender depois. A regra está em `noteRequired`, em `findings.transitions.ts`, e o front espelha a mesma regra para pedir o texto antes de enviar.

```mermaid
stateDiagram-v2
    [*] --> OPEN
    OPEN --> IN_PROGRESS
    OPEN --> ACCEPTED_RISK
    OPEN --> FALSE_POSITIVE
    IN_PROGRESS --> OPEN
    IN_PROGRESS --> FIXED
    IN_PROGRESS --> ACCEPTED_RISK
    IN_PROGRESS --> FALSE_POSITIVE
    FIXED --> VERIFIED
    FIXED --> IN_PROGRESS
    FIXED --> OPEN
    VERIFIED --> OPEN
    ACCEPTED_RISK --> OPEN
    FALSE_POSITIVE --> OPEN
```

Legenda: `OPEN` aberto, `IN_PROGRESS` em andamento, `FIXED` corrigido, `VERIFIED` verificado, `ACCEPTED_RISK` risco aceito e `FALSE_POSITIVE` falso positivo.

Nas estatísticas e nos filtros, um achado "ainda aberto" é o que está em `OPEN` ou `IN_PROGRESS`. Um achado `FIXED` já foi corrigido e só aguarda a verificação, por isso não conta como pendente. "Vencido" é um achado ainda aberto com prazo no passado, e "parado" é um achado ainda aberto há mais de N dias (30 por padrão).

Para evitar conflito, a mudança de status só é aplicada se o status ainda for o mesmo que foi lido. Se outra pessoa mudou nesse meio tempo, a API responde 409.

## Deduplicação, relatório e resumo

Três funções do back trabalham sobre os achados já cadastrados. Nas três, as regras ficam em funções puras, separadas do acesso ao banco, o que facilita o teste.

- **Deduplicação** (`findings.duplicates.ts`): ao registrar um achado, a API compara com os achados **ainda abertos do mesmo ativo**. Um achado sem ativo é comparado com os que também não têm. É duplicata provável quando o CVE é o mesmo, quando o título é parecido, ou quando o CWE é o mesmo e os títulos têm palavras em comum. A semelhança do título é medida pelas palavras em comum (similaridade de Jaccard), ignorando acentos, pontuação e palavras como "de" e "the". É só um aviso: o achado é criado do mesmo jeito, e a resposta traz as possíveis duplicatas. O front consulta a mesma regra enquanto o formulário é preenchido, por `GET .../findings/duplicates`.
- **Relatório** (`reports/`): exporta os achados do projeto em CSV ou Markdown, com os mesmos critérios de aberto, vencido e parado do dashboard. O CSV neutraliza células que começam com `=`, `+`, `-` ou `@`, e o Markdown escapa o texto do usuário. Um projeto com mais achados do que cabe num relatório recebe 422.
- **Resumo automático** (`summary/`): um texto curto sobre a situação do projeto, montado por template, com frases fixas e os números encaixados. Não há IA: o mesmo projeto gera sempre o mesmo texto.
- **Datas:** "vencido" compara o prazo com o dia de hoje no fuso de `APP_TIMEZONE` (padrão `America/Manaus`), e não em UTC. Sem isso, um prazo de hoje apareceria vencido a partir das 20h no horário de Manaus.

## Front-end

O front é uma SPA em React 19, Vite 8 e TypeScript estrito. Não usa Next.js: todas as telas ficam atrás de login, e a sessão é um cookie da API. Um servidor do Next ficaria entre o navegador e a API sem receber esse cookie, então não teria o que renderizar no servidor.

### Estrutura de pastas

```
frontend/src/
├── main.tsx        ponto de entrada: tema e aplicação
├── App.tsx         TanStack Query e o roteador
├── app/            rotas, controle de acesso, layout e menu lateral
├── pages/          uma página por rota
├── features/       um módulo por recurso, espelhando o back
│   ├── auth/
│   ├── users/
│   ├── projects/
│   ├── assets/
│   ├── members/
│   ├── findings/
│   ├── evidence/
│   ├── stats/
│   └── catalog/
├── components/     peças de formulário e de layout reutilizáveis
│   └── ui/         componentes gerados pelo shadcn
├── lib/            cliente da API, erros e cache
├── hooks/          hooks genéricos (debounce, tema, tela pequena)
└── styles/         cores de severidade e de status
```

### Como cada recurso é organizado

Cada pasta em `features/` segue o mesmo padrão, com os arquivos de que o recurso precisa:

| Arquivo | Responsabilidade |
| --- | --- |
| `api.ts` | Funções que chamam a API, uma por endpoint |
| `types.ts` | Tipos das respostas da API |
| `schema.ts` | Validação dos formulários com zod, com os mesmos limites do back |
| `use-*.ts` | Consultas e mutações do TanStack Query |
| `*.tsx` | Componentes do recurso: tabelas, formulários e diálogos |
| `permissions.ts` | Quais ações cada usuário vê, com as mesmas regras de papel e de dono do back |
| `labels.ts` | Textos em português para os valores dos enums |

### Rotas e controle de acesso

| Rota | Página | Quem entra |
| --- | --- | --- |
| `/login` e `/register` | Login e cadastro | Só quem não está logado |
| `/` | Dashboard geral | Logado |
| `/projects` | Lista de projetos, com busca | Logado |
| `/projects/:projectId` | Painel do projeto: números, gráficos, resumo e relatório | Logado |
| `/projects/:projectId/findings` | Lista de achados, com filtros | Logado |
| `/projects/:projectId/findings/:findingId` | Detalhe do achado: status, histórico e evidências | Logado |
| `/projects/:projectId/assets` | Ativos | Logado |
| `/projects/:projectId/members` | Membros | Logado |
| `/admin/users` | Usuários e papéis | Administrador |
| qualquer outra | Página 404 | Todos |

Três componentes em `app/auth-guards.tsx` controlam a entrada. O `RequireAuth` manda quem não está logado para o login e guarda a página pedida, para voltar a ela depois de entrar. O `RequireRole` mostra a página 403 para quem não tem o papel. O `PublicOnly` tira do login e do cadastro quem já está logado. A participação no projeto não é conferida no front: quem decide é a API, que responde 404 para quem não é membro.

As páginas logadas ficam dentro do `AppLayout`, com o menu lateral (os itens dependem do papel) e o botão de sair. Esconder um item do menu ou uma rota não protege nada. Serve só para o usuário não esbarrar numa ação que a API vai recusar.

### Conversa com a API

- Todas as chamadas passam por `lib/api.ts`. Ele monta a URL a partir de `VITE_API_URL`, manda os cookies (`credentials: "include"`) e envia o corpo como JSON, ou como `FormData` no upload de evidências.
- Em toda requisição que não é `GET`, o cliente manda o token CSRF no cabeçalho `X-CSRF-Token`. O token é pedido uma vez em `GET /csrf-token` e fica só na memória da página, nunca no `localStorage`. Depois do login e do logout ele é descartado, porque a API amarra o token à sessão. Se a API recusar o token, o cliente busca um novo e repete a requisição uma única vez.
- Toda resposta de erro vira um `ApiError`, com o status, a mensagem e os `details` por campo do formato `{ error, details }` da API. Uma falha de rede vira um `ApiError` com status 0.
- Os downloads (relatório e evidências) são links comuns, montados por `apiUrl`: num `GET`, o navegador manda o cookie de sessão sozinho.

### Cache e sessão

- Os dados da API ficam no cache do TanStack Query. As chaves estão todas em `lib/query-keys.ts`, organizadas por prefixo: tudo que é de projeto fica debaixo de `["projects"]`, e os achados de um projeto debaixo de `["projects", "findings", id]`. Depois de uma mudança, o front invalida o prefixo, e todas as listas e detalhes afetados são buscados de novo.
- As duplicatas ficam fora do prefixo dos achados de propósito: salvar um achado não pode refazer essa consulta com o formulário aberto, senão o achado novo apareceria como duplicata de si mesmo.
- O usuário logado vem de `GET /auth/me`. Qualquer 401, em qualquer consulta ou mutação, zera esse usuário no cache, e as rotas protegidas mandam para o login. Isso cobre a sessão que expirou ou que foi encerrada em outra aba.
- Erros 4xx não são repetidos, porque são respostas definitivas da API. Os outros são tentados até mais duas vezes. Os dados valem por 30 segundos antes de serem buscados de novo.

### Formulários e regras espelhadas

- Os formulários usam react-hook-form com os schemas zod de cada recurso. A maioria dos erros aparece antes do envio, e a API valida tudo de novo.
- A senha do cadastro é contada em bytes, até 72, como no back (acento e emoji ocupam mais de um byte). O login aceita até 72 caracteres.
- O controle de status só oferece as transições válidas: `features/findings/transitions.ts` espelha a tabela do back. Se outra pessoa mudar o status antes, a API recusa com 409.
- Quando front e back divergem, vale o back.

### Visual

Tailwind 4 e shadcn/ui (sobre Base UI), com ícones Lucide e a fonte Geist. Os componentes do shadcn são copiados para `components/ui/` e tratados como código gerado. O tema claro ou escuro segue o sistema e pode ser trocado no botão de tema. As cores de severidade e de status ficam em `styles/findings.css`, com contraste mínimo de 4,5:1 nos dois temas, e o selo sempre traz o texto, então a cor nunca é a única informação.

## Testes

**Back-end.** O Vitest roda dois projetos separados:

- **unit** (`*.test.ts`): funções puras, sem banco e sem rede, como os schemas, a tabela de transições, a deduplicação, o formato do relatório, o template do resumo, as datas e os dados do seed.
- **integration** (`*.integration.test.ts`): a API inteira, por HTTP, com MySQL e Redis de verdade. Cobrem autenticação, limite de tentativas, permissões e IDOR, transições, histórico, validação, evidências, estatísticas, relatório e resumo.

O banco dos testes de integração é o serviço `db-test` do compose (porta 3307, dados em memória). O `npm run test:integration` sobe esse banco sozinho, o `globalSetup` aplica as migrations antes de começar, e os arquivos rodam um de cada vez, porque compartilham o mesmo banco e o mesmo Redis. O apoio aos testes fica em `src/test/`.

**Front-end.** Vitest com jsdom e Testing Library. Os testes ficam ao lado do código e cobrem o cliente da API e o CSRF, a sessão, as rotas e os papéis, as páginas e os formulários.

**Cobertura.** Os dois projetos medem a cobertura e têm um mínimo (`thresholds`): se ela cair abaixo dele, a CI quebra. Ficam fora do cálculo o código gerado (`src/generated` no back e `src/components/ui` no front), o apoio aos testes e os próprios arquivos de teste.

**Onde rodam.** A CI roda todos os testes, com MySQL 8.4 e Redis 8 como serviços. O `pre-push` roda os testes unitários do back e todos os testes do front.

## Infraestrutura e deploy

### Desenvolvimento

O `backend/compose.yaml` sobe o MySQL 8.4 e o Redis 8, publicados só em `127.0.0.1`. As senhas vêm do `.env`, e o compose se recusa a subir sem elas. No MySQL, um script de inicialização deixa o usuário da aplicação só com as permissões de que ela precisa, e só no banco do VulnCase.

Dois serviços ficam em perfis próprios e não sobem com um `docker compose up` simples:

- `db-test` (perfil `test`): o banco dos testes de integração, com os dados em memória.
- `api` (perfil `app`): a API na imagem de produção, com volume para os uploads, esperando o banco e o Redis ficarem saudáveis. Serve para rodar tudo em container. No dia a dia a API roda com `npm start`, fora do container, e o perfil separado evita que as duas disputem a porta 3333.

### Imagem Docker

O `backend/Dockerfile` tem quatro estágios: build, desenvolvimento, testes e produção. O de produção:

- instala só as dependências de produção, mais o CLI do Prisma para rodar `prisma migrate deploy`;
- leva apenas o código compilado, com dono root e somente leitura para o processo;
- roda com o usuário `node`, sem privilégios de root;
- tem a pasta de uploads como única pasta gravável pelo processo;
- tem `HEALTHCHECK` em `/ready`.

### Saúde e desligamento

- `GET /health` responde se o processo está de pé, sem consultar nada.
- `GET /ready` confere o MySQL e o Redis e responde 503 se algum deles não responder. É o endereço usado pelo healthcheck do container e pelo Render.
- Ao receber `SIGTERM` ou `SIGINT`, o `main.ts` para de aceitar conexões, espera as requisições em andamento terminarem e fecha o Redis e o Prisma antes de sair. É o sinal que o Render e o Docker mandam a cada deploy ou parada.

### Produção

| Parte | Onde | Configuração |
| --- | --- | --- |
| Front-end | Vercel | `VITE_API_URL` com a URL pública da API (lida no build); todas as rotas caem no `index.html`, para o React Router resolver; headers de segurança e CSP no `vercel.json` |
| API | Render | `NODE_ENV=production`; `CORS_ORIGIN` com a URL do front; `COOKIE_SECURE=true`; `TRUST_PROXY` ligado; segredos novos, de 32 caracteres ou mais; disco persistente em `UPLOAD_DIR`; `prisma migrate deploy` antes de cada versão subir; health check em `/ready` |
| MySQL e Redis | Serviços gerenciados | `DATABASE_URL` e `REDIS_URL` configuradas na API |
| Domínio | `josivalsalvador.dev` | Um subdomínio para o front e outro para a API |

O domínio `.dev` só funciona com HTTPS (o navegador obriga), então o cookie `secure` e o prefixo `__Host-` do cookie de CSRF valem desde o primeiro acesso. Os headers do front estão explicados em [`seguranca.md`](seguranca.md).

### Esteira de qualidade e segurança

Os hooks do Git, a CI, a auditoria de dependências, a varredura de segredos e o Dependabot estão descritos em [`secure-sdlc.md`](secure-sdlc.md).