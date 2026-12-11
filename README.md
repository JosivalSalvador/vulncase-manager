# VulnCase Manager

Ferramenta para registrar, priorizar e acompanhar vulnerabilidades e achados de segurança. É o projeto da **Trilha 3 (VulnCase)** do Projeto Integrador do módulo Segurança Aplicada e Privacidade.

O VulnCase tem duas partes neste repositório: uma API REST (`backend/`) e uma aplicação web em React (`frontend/`).

## O problema que a ferramenta resolve

Achados de segurança costumam ficar espalhados em planilhas, anotações, PDFs e mensagens de equipe. O VulnCase concentra tudo num só lugar: a equipe cadastra um projeto e seus ativos, registra cada vulnerabilidade com severidade, status, responsável e correção proposta, anexa evidências e acompanha o ciclo de correção até a verificação.

Ele organiza os achados, mas não encontra vulnerabilidades sozinho: não é um scanner.

## O que ele faz

- **Projetos, ativos e membros.** Cada projeto tem ativos (web, mobile, rede ou código) e uma lista de membros. Quem não participa de um projeto não o enxerga.
- **Achados.** Título, descrição, severidade (crítica, alta, média, baixa ou informativa), responsável, correção proposta, prazo e referências OWASP, CWE e CVE.
- **Ciclo de correção.** O status segue uma tabela de transições permitidas (aberto, em andamento, corrigido, verificado, risco aceito e falso positivo), e cada mudança fica gravada num histórico, com quem fez.
- **Evidências.** Envio, listagem, download e exclusão de arquivos por achado, com o tipo conferido pelo conteúdo do arquivo.
- **Dashboards.** Números e gráficos na visão geral e em cada projeto: severidade, status, categoria OWASP, achados vencidos e achados parados.
- **Deduplicação.** Ao registrar um achado, a ferramenta avisa se já existe um parecido no mesmo ativo.
- **Relatório e resumo.** Relatório do projeto em CSV ou Markdown e um resumo automático em texto, montado por template.
- **Papéis.** O administrador gerencia usuários e papéis. O analista lê e escreve. O visualizador só lê.

A comparação, ponto a ponto, com o que o enunciado pede está em [`docs/status.md`](docs/status.md).

## Como ele é montado

```
Navegador
  ├── baixa a aplicação ───────> Front-end: SPA em React, na Vercel
  └── chama a API, com cookie ─> API: Express 5, no Render
                                   ├── MySQL 8.4, via Prisma 7
                                   ├── Redis: sessões e limite de tentativas
                                   └── disco persistente: arquivos de evidência
```

A API concentra as regras de negócio e todas as decisões de acesso. O front só esconde o que o usuário não pode fazer. Front e API ficam em subdomínios de `josivalsalvador.dev`, sempre por HTTPS.

## Tecnologias

| Parte | Tecnologia |
| --- | --- |
| API | Node.js 24, TypeScript, Express 5, Prisma 7 e zod |
| Banco e sessões | MySQL 8.4 e Redis 8 |
| Segurança da API | bcryptjs, helmet, csrf-csrf, express-rate-limit, cors, multer e file-type |
| Front-end | React 19, Vite 8, React Router, TanStack Query, react-hook-form e zod |
| Visual | Tailwind 4 e shadcn/ui |
| Testes | Vitest nos dois projetos, mais Testing Library no front |
| Qualidade | ESLint, Prettier, Husky, lint-staged e commitlint |
| Automação | GitHub Actions, CodeQL, gitleaks e Dependabot |
| Hospedagem | Vercel (front) e Render (API), com MySQL e Redis gerenciados |

## Estrutura do repositório

```
vulncase-manager/
├── backend/        API REST (Express, Prisma, MySQL e Redis)
├── frontend/       aplicação web (React e Vite)
├── docs/           documentação do projeto
├── .github/        workflows de CI e de segurança, Dependabot
├── .husky/         hooks do Git (pre-commit, commit-msg, pre-push)
├── package.json    ferramentas da raiz: Husky, lint-staged e commitlint
└── SECURITY.md     como reportar vulnerabilidades
```

Back e front são projetos independentes, cada um com o seu `package.json`, as suas dependências e o seu README. A raiz guarda só o que vale para o repositório inteiro.

## Como rodar

Você precisa de **Node.js 24**, **Docker com Docker Compose** e **git**. Os passos abaixo sobem tudo no seu computador. Cada projeto tem o passo a passo completo no seu README: [back-end](backend/README.md#como-rodar) e [front-end](frontend/README.md#como-rodar).

**1. Na raiz,** instale as ferramentas do repositório. Isso ativa os hooks do Git:

```bash
npm ci
```

**2. Back-end.** Em `backend/`, crie o `.env` e edite as senhas do MySQL e os dois segredos (`SESSION_SECRET` e `CSRF_SECRET`, com 32 caracteres ou mais e diferentes entre si; o comando para gerar está no próprio `.env.example`):

```bash
cd backend
npm ci
cp .env.example .env
docker compose up -d --wait
npx prisma generate
npx prisma migrate deploy
npm run seed
npm start
```

A API sobe em `http://localhost:3333`. Para conferir, abra `http://localhost:3333/ready`.

**3. Front-end.** Em outro terminal, em `frontend/`:

```bash
cd frontend
npm ci
cp .env.example .env
npm run dev
```

A aplicação abre em `http://localhost:5173`.

**4. Entre com um usuário de demonstração.** O `npm run seed` cria quatro usuários e três projetos com achados, e imprime a senha de todos no final. Os usuários são `admin@vulncase.test` (administrador), `ana@vulncase.test` e `bruno@vulncase.test` (analistas) e `carla@vulncase.test` (visualizadora). Um roteiro de demonstração, de ponta a ponta, está em [`docs/status.md`](docs/status.md#roteiro-de-demonstração).

O roteiro de `docs/status.md` é o vigente. Guias avulsos que circularam antes, como `Guia-VulnCase.pdf` e `Guia-VulnCase.txt`, descrevem uma versão anterior do projeto e valem só como registro histórico.

**Se o login der erro 500 logo depois de o MySQL reiniciar** (no log da API, `pool failed to retrieve a connection`), confira se o `DATABASE_URL` do seu `.env` termina em `?allowPublicKeyRetrieval=true`, como no `.env.example`. Sem isso, o driver não completa a autenticação do MySQL 8.4 enquanto o cache de senhas do banco está vazio.

## Qualidade e segurança no desenvolvimento

As verificações fazem parte do caminho que o código percorre, do commit até o deploy, e rodam sozinhas:

- **No commit e no push,** o Husky roda o lint e a formatação nos arquivos alterados, a varredura de segredos (gitleaks, quando instalado), a validação da mensagem do commit (Conventional Commits) e, antes do push, os tipos, o lint, a formatação, o build e os testes.
- **No GitHub,** a CI repete tudo em quatro jobs (qualidade e testes, do back e do front), com MySQL e Redis de verdade. Um workflow de segurança faz a auditoria de dependências (`npm audit`), a varredura de segredos e a revisão de dependências nos pull requests, e roda também toda segunda-feira. O CodeQL analisa o código.
- **A cobertura de testes** é medida nos dois projetos, com um mínimo: se ela cair abaixo dele, a CI quebra.
- **O Dependabot** abre atualizações semanais de dependências.
- **O fluxo de branches:** cada mudança entra na `dev` por pull request, e a `dev` entra na `main` por outro pull request, com merge normal.

Cada etapa e o motivo dela estão em [`docs/secure-sdlc.md`](docs/secure-sdlc.md).

## Documentação

| Documento | Assunto |
| --- | --- |
| [`backend/README.md`](backend/README.md) | Como rodar, configurar, testar e publicar a API |
| [`frontend/README.md`](frontend/README.md) | Como rodar, configurar, testar e publicar o front |
| [`docs/arquitetura.md`](docs/arquitetura.md) | Estrutura do código, modelo de dados, testes e deploy |
| [`docs/api.md`](docs/api.md) | Todos os endpoints e as permissões de cada um |
| [`docs/seguranca.md`](docs/seguranca.md) | Decisões de segurança e o motivo de cada uma |
| [`docs/modelagem-de-ameacas.md`](docs/modelagem-de-ameacas.md) | Modelagem de ameaças (STRIDE) do back e do front |
| [`docs/revisao-owasp.md`](docs/revisao-owasp.md) | Revisão pelo OWASP Top 10:2025 |
| [`docs/secure-sdlc.md`](docs/secure-sdlc.md) | Hooks, CI e auditoria de dependências |
| [`docs/status.md`](docs/status.md) | Requisitos do enunciado comparados com o que foi entregue, roteiro de demonstração e limitações |

Para reportar uma vulnerabilidade no próprio VulnCase, veja o [`SECURITY.md`](SECURITY.md).