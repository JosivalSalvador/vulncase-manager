# Modelagem de ameaças (STRIDE)

Escopo: o VulnCase inteiro, no estado final do projeto. A aplicação web em React (`frontend/`), a API Express, o MySQL, o Redis, os uploads em disco e a esteira que leva o código até a produção. O método é o STRIDE aplicado a cada fronteira de confiança: para cada ameaça, o controle que existe e o arquivo onde ele está.

Este documento responde "o que pode dar errado e o que impede". Os controles em si são explicados em [`seguranca.md`](seguranca.md), a ligação com o OWASP Top 10:2025 está em [`revisao-owasp.md`](revisao-owasp.md) e o processo que mantém tudo isso em dia está em [`secure-sdlc.md`](secure-sdlc.md).

## 1. O que protegemos

- **Achados de vulnerabilidade** (descrição, correção, evidências). Um achado aberto é um mapa de ataque, então é o dado mais sensível do sistema.
- **Contas e sessões** de quem registra e corrige os achados.
- **Histórico de status**, que prova quem mudou o quê e quando.
- **A página que o usuário vê.** Se um invasor controlar o que a aplicação executa no navegador, ele age como o usuário, com tudo o que o usuário pode fazer.
- **Disponibilidade da API**, para a equipe conseguir acompanhar as correções.

## 2. Fronteiras de confiança

```mermaid
flowchart LR
    OUTROS["Outros sites"]
    subgraph NAV["Navegador do usuário"]
        SPA["SPA em React"]
    end
    subgraph VERCEL["Vercel"]
        ESTATICO["Arquivos estáticos do front"]
    end
    subgraph RENDER["Render"]
        API["API Express"]
        DISCO[("Disco: evidências")]
    end
    MYSQL[("MySQL")]
    REDIS[("Redis")]
    REPO["Repositório e CI"]

    OUTROS -->|"F1"| NAV
    ESTATICO -->|"F2"| SPA
    API -->|"F3: texto dos usuários"| SPA
    SPA -->|"F4: JSON, upload, cookie, CSRF"| API
    API -->|"F5"| MYSQL
    API -->|"F6"| REDIS
    API -->|"F7"| DISCO
    REPO -->|"F8"| VERCEL
    REPO -->|"F8"| RENDER
```

| # | Fronteira | O que atravessa |
|---|-----------|-----------------|
| F1 | Outros sites → navegador do usuário | Requisições disparadas por outra página, que o navegador envia com o cookie de sessão, e tentativas de abrir o front dentro de um iframe |
| F2 | Vercel → navegador | HTML, JavaScript e CSS da aplicação |
| F3 | API → página (SPA) | Texto livre dos usuários (títulos, descrições, nomes de ativos, resumo) que a aplicação exibe |
| F4 | Cliente (não confiável) → API | JSON, query string, parâmetros, upload multipart, cookies e token CSRF |
| F5 | API → MySQL (Prisma) | Consultas e dados de todos os projetos |
| F6 | API → Redis | Sessões dos usuários e contadores do limite de tentativas |
| F7 | API → disco | Arquivos de evidência |
| F8 | Repositório → CI → deploy | Código, dependências, segredos e variáveis de ambiente |

Tudo o que chega à API pelo F4 é tratado como hostil, mesmo vindo do nosso próprio front: o navegador é do usuário, e o usuário pode alterar a página, o JavaScript e as requisições. Por isso as regras que importam ficam na API, e o front só ajuda a não esbarrar nelas.

## 3. Ameaças e controles

| STRIDE | Fronteira | Ameaça | Controle | Onde |
|--------|-----------|--------|----------|------|
| **S**poofing | F4 | Adivinhar ou forçar senhas | bcrypt com custo 12; 10 falhas por 15 min no login e 10 cadastros por hora, por IP, com os contadores no Redis (não zeram quando a API reinicia) | `backend/src/resources/auth/auth.service.ts`, `backend/src/middlewares/rateLimit.ts` |
| S | F4 | Burlar o limite de tentativas forjando o cabeçalho `X-Forwarded-For` | `TRUST_PROXY` recebe o número de proxies (`1` no Render), nunca `true`: o Express só confia no salto que o proxy do Render escreveu e ignora o que o cliente colocou antes | `backend/src/app.ts`, `backend/src/utils/getEnv.ts` |
| S | F4 | Descobrir se um e-mail existe pelo login | mesma mensagem 401 para os dois erros e hash falso para igualar o tempo de resposta | `backend/src/resources/auth/auth.service.ts` |
| S | F4, F6 | Fixação ou roubo de sessão | sessão nova a cada login; cookie `httpOnly`, `sameSite=lax` e `secure` em produção; sessão no Redis, 8 h; logout destrói a sessão. O front não guarda nenhum token: o JavaScript da página não tem nada que roubar | `backend/src/middlewares/session.ts`, `backend/src/resources/auth/auth.controller.ts`, `frontend/src/lib/api.ts` |
| S | F1 | CSRF (ação forjada por outro site, com o cookie do usuário) | token duplo amarrado ao usuário da sessão; cookie `__Host-` em produção; `sameSite=lax`; CORS só com a origem do front. No front, o token fica só na memória, é descartado depois do login e do logout e, se a API recusar, é pedido de novo uma única vez | `backend/src/middlewares/csrf.ts`, `backend/src/app.ts`, `frontend/src/lib/api.ts` |
| **T**ampering | F4 | Injeção SQL e dados malformados | toda entrada (body, params, query) passa pelo zod antes do serviço; o Prisma parametriza as consultas | `backend/src/middlewares/validate.ts`, `backend/src/resources/findings/findings.schema.ts` |
| T | F4 | Enviar campos que não deveria (ex.: `role` no cadastro, `status` na edição do achado) | o zod descarta campos fora do schema; autor, projeto, status e papel nunca vêm do cliente | `backend/src/resources/auth/auth.schema.ts`, `backend/src/resources/findings/findings.schema.ts` |
| T | F4 | Pular o fluxo de status ou disputar a mudança | matriz de transições; atualização condicionada ao status lido, na mesma transação do histórico (se alguém mudou antes, 409). O front espelha a tabela só para não oferecer o que a API vai recusar | `backend/src/resources/findings/findings.transitions.ts`, `backend/src/resources/findings/findings.service.ts`, `frontend/src/features/findings/transitions.ts` |
| T | F4, F7 | Arquivo malicioso como evidência | permissão conferida antes de ler o corpo; tipo pelo conteúdo; lista curta (png, jpg, webp, gif, pdf, txt); SVG, HTML e ZIP recusados; 5 MB; nome gerado (uuid); bloqueio de path traversal | `backend/src/resources/evidence/evidence.detect.ts`, `backend/src/resources/evidence/evidence.upload.ts`, `backend/src/lib/storage.ts` |
| T | F4 | Fórmula ou Markdown injetado no relatório exportado | o CSV neutraliza células iniciadas por `=`, `+`, `-`, `@`; o Markdown escapa o texto do usuário | `backend/src/resources/reports/reports.format.ts` |
| T | F3 | XSS armazenado: um achado, um ativo ou um nome com `<script>` ou `javascript:` | todo texto de usuário é exibido como texto (o React escapa); o projeto não usa `dangerouslySetInnerHTML`; o identificador do ativo aparece como texto, não como link; a CSP, na camada seguinte, não executa script inline nem `eval` | `frontend/src/features/findings/finding-details.tsx`, `frontend/src/features/assets/asset-list-table.tsx`, `frontend/vercel.json` |
| T | F2 | Código da aplicação adulterado, ou script de terceiros carregado na página | CSP com `script-src 'self'` (só os scripts do build, nenhum de CDN); instalação reprodutível com `npm ci` e `package-lock.json`; HTTPS obrigatório | `frontend/vercel.json`, `frontend/package-lock.json` |
| T | F1 | Aplicação aberta dentro de um iframe de outro site (clickjacking) | `X-Frame-Options: DENY` e `frame-ancestors 'none'` | `frontend/vercel.json` |
| T | F2 | Usuário alterar o JavaScript no próprio navegador para ver botões, pular validações ou chamar a API de outro jeito | o front só esconde e avisa; a API confere login, participação no projeto, papel e valida tudo de novo | `frontend/src/app/auth-guards.tsx`, `frontend/src/features/*/permissions.ts`, `backend/src/middlewares/` |
| T | F8 | Dependência ou ação do GitHub comprometida entrando pelo repositório | `npm audit` e `dependency-review` na CI; Dependabot semanal; CodeQL; hooks no commit e no push; as mudanças são revisadas em pull request, com a CI rodando antes do merge | `.github/workflows/security.yml`, `.github/dependabot.yml`, `.husky/` |
| **R**epudiation | F5 | Negar que mudou um status | cada troca grava quem, de, para e quando; o achado guarda o relator; não existe rota para editar ou apagar o histórico | `backend/prisma/schema.prisma`, `backend/src/resources/findings/findings.router.ts` |
| R | F4 | Rastrear quem chamou o quê | log de acesso `combined` em produção | `backend/src/app.ts` |
| **I**nformation disclosure | F4 | Ver projeto, achado ou evidência de outra equipe (IDOR) | `requireProjectAccess` em todas as rotas de projeto; quem não é membro recebe 404, sem revelar que o recurso existe; toda consulta de ativo, achado e evidência filtra pelo `projectId` | `backend/src/middlewares/requireProjectAccess.ts`, `backend/src/resources/projects/projects.router.ts`, `backend/src/resources/findings/findings.idor.integration.test.ts` |
| I | F4 | Vazamento em mensagens de erro e em endpoints de saúde | erro 500 genérico, detalhe só no log; o zod devolve campo e mensagem, nunca o valor enviado; o `/ready` responde só 200 ou 503, sem dizer qual serviço falhou | `backend/src/middlewares/errorHandler.ts`, `backend/src/routes/index.ts` |
| I | F4, F7 | Evidência executada no contexto da aplicação ou guardada em cache | sempre `attachment`, tipo vindo do conteúdo validado, `no-store`, `Cross-Origin-Resource-Policy`. O front baixa por link comum e nunca abre o arquivo dentro da página | `backend/src/resources/evidence/evidence.controller.ts`, `frontend/src/features/evidence/` |
| I | F1 | Outro site ler respostas autenticadas da API | CORS com uma única origem (`CORS_ORIGIN`, a URL do front), com credenciais | `backend/src/app.ts` |
| I | F1, F2 | Endereços internos da aplicação vazando para outros sites pelo cabeçalho `Referer`, ou recursos do navegador usados sem necessidade | `Referrer-Policy: strict-origin-when-cross-origin`, `X-Content-Type-Options: nosniff` e `Permissions-Policy` que desliga câmera, microfone e localização | `frontend/vercel.json` |
| I | F2 | Dados sensíveis guardados no navegador | só ficam o tema (`localStorage`, `vulncase-theme`) e se o menu lateral está aberto (cookie `sidebar_state`, do componente do shadcn, que nunca é enviado à API). Token CSRF e dados da API ficam só na memória da página. Qualquer 401 zera o usuário e manda para o login | `frontend/src/components/theme-provider.tsx`, `frontend/src/components/ui/sidebar.tsx`, `frontend/src/lib/query-client.ts` |
| I | F8 | Segredos no repositório, no código entregue ao navegador ou fracos | `gitleaks` no pre-commit e na CI; `.env` fora do git; segredos com no mínimo 32 caracteres, novos em produção; o front não tem segredo (a única variável é `VITE_API_URL`, pública) | `.husky/pre-commit`, `.github/workflows/security.yml`, `backend/src/utils/getEnv.ts`, `frontend/.env.example` |
| **D**enial of service | F4 | Corpo ou arquivo gigante, listas sem fim | JSON até 100 KB; upload até 5 MB, 1 arquivo, 10 evidências por achado; paginação com máximo de 100; relatório com no máximo 5000 achados | `backend/src/app.ts`, `backend/src/resources/evidence/evidence.upload.ts`, `backend/src/utils/pagination.ts` |
| D | F5, F6 | Banco ou Redis fora do ar sem ninguém perceber | `GET /ready` responde 503 se um dos dois falhar; o `HEALTHCHECK` do container e o health check do Render usam esse endereço | `backend/src/routes/index.ts`, `backend/Dockerfile` |
| D | F4 | Deploy ou parada cortando uma gravação no meio | no `SIGTERM` e no `SIGINT`, a API para de aceitar conexões, termina as requisições em andamento e fecha o Redis e o Prisma | `backend/src/main.ts` |
| D | F4 | O próprio front sobrecarregando a API | erros 4xx não são repetidos, os outros no máximo 2 vezes; os dados valem 30 s antes de serem buscados de novo; a busca espera o usuário parar de digitar | `frontend/src/lib/query-client.ts`, `frontend/src/hooks/use-debounced-value.ts` |
| D | F8 | Dependência vulnerável derrubando ou expondo o serviço | `npm audit` dos dois projetos na CI e toda segunda-feira; `dependency-review` em cada pull request; Dependabot semanal | `.github/workflows/security.yml`, `.github/dependabot.yml` |
| **E**levation of privilege | F4 | Usuário comum virar ADMIN | papel padrão `ANALYST`; só ADMIN muda papéis; ninguém muda o próprio papel | `backend/prisma/schema.prisma`, `backend/src/resources/users/users.router.ts` |
| E | F4 | VIEWER alterar dados | `requireRole("ADMIN", "ANALYST")` nas rotas de escrita | `backend/src/middlewares/requireRole.ts`, `backend/src/resources/projects/projects.router.ts` |
| E | F4 | Gerenciar membros sem ser dono do projeto | só o dono ou um ADMIN | `backend/src/resources/members/members.service.ts` |
| E | F4, F2 | Chegar à tela de usuários sem ser ADMIN | o `RequireRole` mostra a página 403, mas quem protege é a API: as rotas de `/users` só aceitam ADMIN | `frontend/src/app/auth-guards.tsx`, `backend/src/resources/users/users.router.ts` |
| E | F4, F6 | Conta apagada ou rebaixada continuar com o acesso antigo | o usuário é relido do banco a cada requisição: mudança de papel vale na hora, e conta apagada recebe 401 | `backend/src/middlewares/requireAuth.ts` |
| E | F5, F7 | Invasor ganhar root no container ou usar o banco além do necessário | a imagem de produção roda como `node`, com o código em somente leitura e só a pasta de uploads gravável; o MySQL e o Redis do compose só ficam em `127.0.0.1`; o usuário da aplicação no MySQL só tem as permissões que ela precisa | `backend/Dockerfile`, `backend/compose.yaml` |

## 4. Onde a defesa tem mais camadas

Nem toda ameaça pesa o mesmo. Estas cinco foram tratadas com mais de uma camada, de modo que a falha de uma não basta para o ataque dar certo.

| Ameaça | Por que pesa | Camadas |
|--------|--------------|---------|
| Ler dados de outra equipe (IDOR) | Achados abertos são um mapa de ataque | login, participação no projeto (404), filtro por `projectId` em toda consulta, ativo e responsável conferidos no mesmo projeto, teste automatizado de IDOR |
| Sequestro de sessão ou ação forjada | Quem tem a sessão age como o usuário | cookie `httpOnly`, `sameSite=lax` e `secure`, sessão no Redis com id novo a cada login, token CSRF amarrado à sessão, CORS de uma origem, nenhum token no JavaScript do front |
| Arquivo malicioso como evidência | É a única entrada que carrega conteúdo de fora | permissão antes do corpo, tipo pelo conteúdo, lista curta, nome gerado, download sempre como anexo |
| Script injetado no texto de um achado | O texto livre aparece para toda a equipe | validação na API, texto sempre como texto no React, sem `dangerouslySetInnerHTML`, CSP sem script inline |
| Dependência ou segredo comprometido | Passa por cima de todos os controles do código | lockfile e `npm ci`, `npm audit`, `dependency-review`, Dependabot, CodeQL, gitleaks no commit e na CI |

## 5. Riscos que ficam (e por quê)

- **Limite de tentativas só por IP**, no login e no cadastro. Não há bloqueio por conta nem limite geral de requisições, e muitas pessoas atrás do mesmo IP dividem o mesmo contador.
- **Autenticação básica.** A senha só tem regra de tamanho (8 a 72 bytes), sem checagem de senhas vazadas, sem recuperação de senha e sem segundo fator. Para um protótipo é aceitável.
- **O cadastro revela se o e-mail existe** (409). A troca foi aceita por usabilidade, e o limite de 10 cadastros por hora e o CSRF obrigatório reduzem a enumeração.
- **Evidências sem antivírus** e em disco. O tipo é conferido pelo conteúdo, mas o conteúdo de PDFs e textos não é analisado. Por isso o download é sempre como anexo.
- **Auditoria só do status.** As demais ações aparecem apenas no log de acesso, que não é imutável nem centralizado.
- **A CSP não tem relatório de violações.** Se um script for bloqueado, o navegador bloqueia, mas ninguém é avisado.
- **O navegador do usuário está fora do controle da aplicação.** Extensões maliciosas, malware na máquina e páginas falsas que imitam o login (phishing) não são cobertos. O que limita o estrago é o cookie `httpOnly`, que o JavaScript da página não lê, e a sessão de 8 horas.
- **Dados em repouso:** a cifragem do banco e do disco depende dos provedores, não da aplicação.
- **GitHub Actions e imagens Docker** fixadas por versão, e não por hash.
- **O administrador enxerga todos os projetos**, por desenho.

## 6. Como manter esta modelagem

A tabela da seção 3 precisa ser revista quando entrar algo que muda a superfície de ataque: uma rota nova, um campo de texto livre que a tela vai exibir, um tipo de arquivo aceito no upload, uma variável de ambiente nova, uma origem nova no CORS ou na CSP, ou um serviço novo na infraestrutura. A revisão faz parte do processo descrito em [`secure-sdlc.md`](secure-sdlc.md).