# VulnCase: front-end

Aplicação web do VulnCase, a ferramenta de gestão de achados, riscos e correções da **Trilha 3** do Projeto Integrador (Segurança Aplicada e Privacidade). É uma SPA em React que mostra e edita tudo o que a [API](../backend/README.md) guarda: projetos, ativos, membros, achados com status e histórico, evidências, dashboards, relatório e resumo.

O front não tem servidor nem banco próprios. Todo dado vem da API, chamada pelo navegador, e toda decisão de acesso é da API. O front só esconde o que o usuário não pode fazer.

Este README explica como rodar, testar e publicar o front. O resto está na pasta [`docs/`](../docs/):

| Documento                                                    | Assunto                                                           |
| ------------------------------------------------------------ | ----------------------------------------------------------------- |
| [`arquitetura.md`](../docs/arquitetura.md)                   | Estrutura do código, cache, sessão e deploy                       |
| [`api.md`](../docs/api.md)                                   | Endpoints que o front consome                                     |
| [`seguranca.md`](../docs/seguranca.md)                       | Cabeçalhos, CSP e as regras de segurança do front (seções 9 e 10) |
| [`modelagem-de-ameacas.md`](../docs/modelagem-de-ameacas.md) | Ameaças do navegador e da SPA                                     |
| [`secure-sdlc.md`](../docs/secure-sdlc.md)                   | Hooks, CI e auditoria de dependências                             |

## Tecnologias

| Parte        | Tecnologia                                                                |
| ------------ | ------------------------------------------------------------------------- |
| Base         | React 19, Vite 8 e TypeScript em modo estrito                             |
| Rotas        | React Router 8                                                            |
| Dados da API | TanStack Query 5                                                          |
| Formulários  | react-hook-form e zod 4 (a mesma versão do back)                          |
| Visual       | Tailwind 4 e shadcn/ui (sobre Base UI), com ícones Lucide e a fonte Geist |
| Testes       | Vitest 5, Testing Library e jsdom                                         |

O projeto **não usa Next.js**: todas as telas ficam atrás de login, e a sessão é um cookie da API. Um servidor do Next ficaria entre o navegador e a API sem receber esse cookie, então não teria o que renderizar no servidor.

## Telas

| Rota                                       | Tela                                                     | Quem entra              |
| ------------------------------------------ | -------------------------------------------------------- | ----------------------- |
| `/login` e `/register`                     | Login e cadastro                                         | Só quem não está logado |
| `/`                                        | Dashboard geral                                          | Logado                  |
| `/projects`                                | Lista de projetos, com busca                             | Logado                  |
| `/projects/:projectId`                     | Painel do projeto: números, gráficos, resumo e relatório | Logado                  |
| `/projects/:projectId/findings`            | Lista de achados, com filtros                            | Logado                  |
| `/projects/:projectId/findings/:findingId` | Detalhe do achado: status, histórico e evidências        | Logado                  |
| `/projects/:projectId/assets`              | Ativos                                                   | Logado                  |
| `/projects/:projectId/members`             | Membros                                                  | Logado                  |
| `/admin/users`                             | Usuários e papéis                                        | Administrador           |
| qualquer outra                             | Página 404                                               | Todos                   |

O menu lateral mostra só os itens que o papel do usuário pode usar. Quem não é membro de um projeto não o enxerga: a API responde 404.

## Como rodar

Você precisa de **Node.js 24** (a versão da CI) e da **API rodando**. Se ainda não subiu o back, siga o [passo a passo do back-end](../backend/README.md#como-rodar). Os comandos abaixo rodam dentro de `frontend/`.

**1. Instale as dependências e crie o `.env`.**

```bash
cd frontend
npm ci
cp .env.example .env
```

O `.env` tem uma variável só, a `VITE_API_URL`, e o valor do exemplo (`http://localhost:3333`) já aponta para a API local. Sem ela, toda chamada à API falha com um erro pedindo para copiar o `.env.example`.

**2. Inicie o servidor de desenvolvimento.**

```bash
npm run dev
```

A aplicação abre em `http://localhost:5173`, com recarga automática a cada alteração. A porta é fixa de propósito: o CORS do back só libera essa origem, então, se ela estiver ocupada, o Vite falha em vez de trocar de porta.

**3. Entre com um usuário de demonstração.** Se você rodou o `npm run seed` no back, use qualquer um dos [usuários de demonstração](../backend/README.md#dados-de-demonstração), como `admin@vulncase.test`. Ou crie uma conta na tela de cadastro: ela nasce como analista.

## Variável de ambiente

| Variável       | Para que serve                                                                   |
| -------------- | -------------------------------------------------------------------------------- |
| `VITE_API_URL` | URL pública da API, sem barra no final. Em produção, use o endereço HTTPS da API |

Tudo o que começa com `VITE_` é copiado para o código entregue ao navegador, e a variável é lida **na hora do build**, não na hora de abrir a página. Por isso o front não tem nenhum segredo: nem deve ter.

## Scripts

| Comando                                   | O que faz                                               |
| ----------------------------------------- | ------------------------------------------------------- |
| `npm run dev`                             | Servidor de desenvolvimento, em `http://localhost:5173` |
| `npm run build`                           | Confere os tipos e gera o site estático em `dist/`      |
| `npm run preview`                         | Serve o `dist/` localmente, para testar o build         |
| `npm run typecheck`                       | Confere os tipos, sem gerar arquivos                    |
| `npm run lint`                            | Roda o ESLint                                           |
| `npm run format` e `npm run format:check` | Formata com o Prettier, ou só confere                   |
| `npm test`                                | Roda todos os testes uma vez                            |
| `npm run test:watch`                      | Roda os testes e repete a cada alteração                |
| `npm run test:coverage`                   | Roda os testes e mede a cobertura                       |

## Estrutura

```
frontend/
├── src/
│   ├── main.tsx        ponto de entrada: tema e aplicação
│   ├── App.tsx         TanStack Query e o roteador
│   ├── app/            rotas, controle de acesso, layout e menu lateral
│   ├── pages/          uma página por rota
│   ├── features/       um módulo por recurso, espelhando o back
│   │   ├── auth/  users/  projects/  assets/  members/
│   │   └── findings/  evidence/  stats/  catalog/
│   ├── components/     peças de formulário e de layout reutilizáveis
│   │   └── ui/         componentes gerados pelo shadcn
│   ├── lib/            cliente da API, erros e cache
│   ├── hooks/          hooks genéricos (debounce, tema, tela pequena)
│   └── styles/         cores de severidade e de status
├── public/
├── vercel.json         cabeçalhos de segurança, CSP e fallback das rotas
└── components.json     configuração do shadcn
```

Cada pasta de `features/` tem os arquivos de que o recurso precisa:

| Arquivo          | Responsabilidade                                                             |
| ---------------- | ---------------------------------------------------------------------------- |
| `api.ts`         | Funções que chamam a API, uma por endpoint                                   |
| `types.ts`       | Tipos das respostas da API                                                   |
| `schema.ts`      | Validação dos formulários com zod, com os mesmos limites do back             |
| `use-*.ts`       | Consultas e mutações do TanStack Query                                       |
| `*.tsx`          | Componentes do recurso: tabelas, formulários e diálogos                      |
| `permissions.ts` | Quais ações cada usuário vê, com as mesmas regras de papel e de dono do back |
| `labels.ts`      | Textos em português para os valores dos enums                                |

O import `@/` aponta para `src/`: `@/lib/api` é `src/lib/api.ts`.

## Como o front conversa com a API

- Todas as chamadas passam por `src/lib/api.ts`, que monta a URL a partir da `VITE_API_URL`, manda os cookies (`credentials: "include"`) e envia JSON, ou `FormData` no upload de evidências.
- Em toda requisição que não é `GET`, o cliente manda o token CSRF no cabeçalho `X-CSRF-Token`. O token fica **só na memória da página**, nunca no `localStorage`, e é descartado depois do login e do logout. Se a API recusar o token, o cliente pede outro e repete a requisição uma única vez.
- Toda resposta de erro vira um `ApiError`, com o status, a mensagem e os `details` por campo. Uma falha de rede vira um `ApiError` com status 0.
- O usuário logado vem de `GET /auth/me`. Qualquer 401 zera esse usuário no cache, e as rotas protegidas mandam para o login, o que cobre a sessão que expirou.
- Os downloads (relatório e evidências) são links comuns: num `GET`, o navegador manda o cookie de sessão sozinho, e o arquivo sai como anexo.
- As regras de negócio que o front repete (limites dos campos, a senha contada em bytes, as transições de status) existem só para o usuário ver o erro antes do envio. Quando front e back divergem, **vale o back**.

## Testes

Os testes ficam ao lado do código que testam (`*.test.ts` e `*.test.tsx`). Usam Vitest com jsdom e Testing Library, e cobrem o cliente da API e o CSRF, a sessão, as rotas e os papéis, as páginas e os formulários. Cada tela entra com os seus testes.

```bash
npm test
```

O `npm run test:coverage` mede a cobertura e gera um relatório em HTML em `coverage/`. Há um mínimo de cobertura (`thresholds` no `vite.config.ts`): se ela cair abaixo dele, a CI quebra. Ficam fora do cálculo os componentes gerados pelo shadcn (`src/components/ui`), o apoio aos testes (`src/test`), o `main.tsx` e os próprios arquivos de teste.

## Segurança

O front é uma SPA, e toda decisão de segurança que importa fica na API. Mesmo assim, ele segue regras próprias:

- nenhuma credencial no navegador além do cookie `httpOnly` da sessão;
- texto do usuário sempre como texto: o React escapa o conteúdo, e o projeto não usa `dangerouslySetInnerHTML` nem monta HTML a partir de dados da API. O ESLint barra `dangerouslySetInnerHTML`, `innerHTML`, `eval` e `new Function`;
- o zod roda sem o atalho que usa `new Function` (`src/lib/zod-config.ts`): a CSP não aceita `eval`, e sem isso o navegador registraria uma violação a cada abertura do app;
- as rotas protegidas e os `permissions.ts` são experiência de uso, não proteção: se o front errar, a API recusa;
- o que fica guardado no navegador é só a preferência de tema (`vulncase-theme`, no `localStorage`) e se o menu lateral está aberto (cookie `sidebar_state`, do componente do shadcn), e nenhum dos dois tem dado sensível;
- as dependências são auditadas na CI (`npm audit` e revisão de dependências) e atualizadas pelo Dependabot.

Os cabeçalhos de segurança ficam no [`vercel.json`](vercel.json):

| Cabeçalho                 | Valor                                                                 |
| ------------------------- | --------------------------------------------------------------------- |
| `Content-Security-Policy` | Só o que vem do próprio front, mais a conexão com a API (veja abaixo) |
| `X-Content-Type-Options`  | `nosniff`                                                             |
| `Referrer-Policy`         | `strict-origin-when-cross-origin`                                     |
| `X-Frame-Options`         | `DENY`                                                                |
| `Permissions-Policy`      | `camera=(), microphone=(), geolocation=()`                            |

A CSP não permite script inline nem `eval`, só deixa o `fetch` falar com o próprio front e com a API (`connect-src`), e bloqueia plugins e iframes. Cada diretiva e o motivo dela estão em [`seguranca.md`](../docs/seguranca.md#9-cabeçalhos-http-cors-e-csp).

## Visual

O tema claro ou escuro segue o sistema e pode ser trocado no botão de tema. As cores de severidade e de status ficam em `src/styles/findings.css`, com contraste mínimo de 4,5:1 nos dois temas, e o selo sempre traz o texto, então a cor nunca é a única informação.

Os componentes do shadcn são copiados para `src/components/ui/` e tratados como código gerado: ficam fora da cobertura e não são editados à mão. Para adicionar um, use o CLI do shadcn, que lê o `components.json`:

```bash
npx shadcn add <componente>
```

## Produção

O front é um conjunto de arquivos estáticos, publicado na **Vercel**, em um subdomínio de `josivalsalvador.dev`. A API fica em outro subdomínio do mesmo domínio: são origens diferentes, mas o mesmo _site_, e é isso que faz o navegador enviar o cookie de sessão (`SameSite=Lax`) nas chamadas do front para a API.

| Configuração     | Valor                                                                    |
| ---------------- | ------------------------------------------------------------------------ |
| `VITE_API_URL`   | A URL pública da API, por HTTPS (lida no build)                          |
| Comando de build | `npm run build`                                                          |
| Pasta publicada  | `dist/`                                                                  |
| Rotas            | Todas caem no `index.html`, para o React Router resolver (`vercel.json`) |
| Cabeçalhos e CSP | Os do `vercel.json`                                                      |

Se a URL da API mudar, atualize **duas** coisas: a `VITE_API_URL` na Vercel e o `connect-src` da CSP no `vercel.json`. Se só uma delas mudar, o navegador bloqueia as chamadas. No lado da API, o `CORS_ORIGIN` precisa ser a URL do front.

O passo a passo completo do deploy está em [`arquitetura.md`](../docs/arquitetura.md#produção).

## Como contribuir

- As mensagens de commit seguem o Conventional Commits, com o escopo `frontend` para o que mudar aqui. Exemplo: `feat(frontend): adiciona a tela de evidências`.
- Antes de cada commit, o Husky roda o ESLint e o Prettier nos arquivos alterados e confere a mensagem. Antes de cada push, roda a checagem de tipos, o lint, a formatação, o build e os testes.
- A CI roda de novo a qualidade (tipos, lint, formatação e build) e os testes com cobertura, além da auditoria de dependências.

Antes de abrir um pull request, vale rodar dentro de `frontend/`:

```bash
npm run typecheck && npm run lint && npm run format:check && npm run build && npm run test:coverage
```

Cada etapa da esteira e o motivo dela estão em [`secure-sdlc.md`](../docs/secure-sdlc.md).
