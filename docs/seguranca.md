# Segurança

O VulnCase guarda informações sensíveis: vulnerabilidades ainda não corrigidas e as evidências delas. Se um vazamento acontecesse aqui, o estrago seria maior do que num sistema comum. Por isso a segurança entrou no projeto desde o começo, em camadas: se uma falhar, a seguinte ainda protege.

Este documento descreve cada decisão, o motivo dela e onde está no código, ligando com os CWE correspondentes. Ele tem três documentos irmãos:

- [`modelagem-de-ameacas.md`](modelagem-de-ameacas.md): as ameaças, fronteira por fronteira (STRIDE);
- [`revisao-owasp.md`](revisao-owasp.md): cada categoria do OWASP Top 10:2025 e os controles que a atendem;
- [`secure-sdlc.md`](secure-sdlc.md): a segurança no processo de desenvolvimento.

## 1. Autenticação e senhas

**O que foi feito**

- As senhas são guardadas só como hash bcrypt, com 12 rounds de custo. A senha em si nunca vai ao banco nem aparece em resposta.
- No cadastro, a senha precisa ter no mínimo 8 caracteres e no máximo **72 bytes**. O bcrypt só considera os primeiros 72 bytes, e acentos e emojis ocupam mais de um. Aceitar mais que isso cortaria o resto em silêncio e daria uma falsa sensação de segurança. O front conta em bytes também, para avisar antes do envio.
- No login o limite é de 72 caracteres. Toda senha aceita no cadastro cabe nele.
- O login responde sempre com a mesma mensagem ("E-mail ou senha inválidos"), exista o usuário ou não.
- Quando o e-mail não existe, o servidor compara a senha contra um hash falso. Assim o tempo de resposta não revela se a conta existe (CWE-208).
- O e-mail é normalizado (sem espaços, em minúsculas) antes de ser validado, para não haver duas contas "diferentes" com o mesmo e-mail.
- Há limite de tentativas: 10 logins com falha a cada 15 minutos e 10 cadastros por hora, por IP. Logins bem-sucedidos não contam. Passou do limite, a resposta é 429 (CWE-307). Os contadores ficam no Redis, então não zeram quando a API reinicia.
- As respostas de autenticação devolvem só id, e-mail, nome e papel do usuário.

**Sobre o IP real:** em produção a API fica atrás do proxy do Render, e o IP que chega à conexão é o do proxy. A variável `TRUST_PROXY` diz ao Express quantos proxies existem na frente (`1` no Render), e ele passa a ler o IP real do `X-Forwarded-For`. O valor é um número, nunca `true`: com `true`, o Express confiaria em qualquer cabeçalho enviado pelo cliente, e um `X-Forwarded-For` falso bastaria para driblar o limite de tentativas.

**Por quê:** impedir que um vazamento do banco exponha senhas, dificultar força bruta e não dar pistas a quem tenta descobrir contas.

**Onde:** `backend/src/resources/auth/`, `backend/src/middlewares/rateLimit.ts` e `backend/src/app.ts`.

## 2. Sessão

**O que foi feito**

- A sessão fica no servidor, no Redis. O navegador só recebe um cookie (`sid`) com o identificador.
- O cookie é `httpOnly` (o JavaScript da página não lê), `sameSite=lax` e `secure` quando `COOKIE_SECURE=true`, que é o padrão em produção. A sessão dura 8 horas.
- No login, o identificador da sessão é regenerado, o que impede a fixação de sessão (CWE-384). No logout, a sessão é destruída no Redis e o cookie é apagado.
- A cada requisição autenticada o usuário é recarregado do banco. Se o papel dele mudou, a mudança vale na hora. Se a conta foi apagada, a sessão deixa de valer e a resposta é 401.
- Não é criada sessão para visitantes que não fizeram login (`saveUninitialized: false`).
- O front não guarda nenhum token: a única credencial é o cookie `httpOnly`, que o JavaScript da página não consegue ler.

**Por quê:** com sessão no servidor dá para encerrar um acesso de verdade, coisa que um token assinado e já emitido não permite sem complicações extras.

**Sobre o domínio:** front e API ficam em subdomínios de `josivalsalvador.dev`. São origens diferentes, mas o mesmo *site*, e por isso o navegador envia o cookie `sameSite=lax` nas chamadas do front para a API sem precisar de `sameSite=none`, que deixaria o cookie ir também em requisições de outros sites.

**Onde:** `backend/src/middlewares/session.ts`, `requireAuth.ts` e `backend/src/resources/auth/auth.controller.ts`.

## 3. Proteção contra CSRF

**O que foi feito**

- Todas as requisições que alteram dados exigem um token CSRF (padrão de cookie duplicado, com a biblioteca `csrf-csrf`). O cliente pede o token em `GET /csrf-token` e o devolve no cabeçalho `x-csrf-token` nas requisições seguintes.
- O token é amarrado ao usuário da sessão, então um token de outra pessoa não serve.
- Em produção o cookie do token usa o prefixo `__Host-`, que o navegador só aceita com `secure` e sem escopo de subdomínio.
- No front, o token fica só na memória da página (nunca no `localStorage`), é descartado depois do login e do logout e, se a API recusar, é buscado de novo uma única vez.
- Isso se soma ao `sameSite=lax` do cookie de sessão e ao CORS restrito à origem do front.

**Por quê:** como a autenticação usa cookies, o navegador os envia sozinho em qualquer requisição para a API, inclusive nas disparadas por outro site. O token CSRF prova que a requisição saiu do nosso front (CWE-352).

**Onde:** `backend/src/middlewares/csrf.ts`, a rota `/csrf-token` em `backend/src/routes/index.ts` e `frontend/src/lib/api.ts`.

## 4. Autorização e controle de acesso

É a área mais trabalhada, porque falhas de controle de acesso são a primeira da lista do OWASP (A01).

**Três camadas, nesta ordem**

1. **Estar logado** (`requireAuth`).
2. **Participar do projeto** (`requireProjectAccess`). Só membros e administradores entram. Quem não participa recebe 404, como se o projeto não existisse, para não revelar que ele existe.
3. **Ter o papel certo** (`requireRole`). Administrador e analista podem criar e alterar. Visualizador só lê.

**Regras extras para ações sensíveis**

| Ação | Quem pode |
| --- | --- |
| Excluir projeto | Dono ou administrador |
| Excluir achado | Quem registrou, dono do projeto ou administrador |
| Excluir evidência | Quem enviou, dono do projeto ou administrador |
| Adicionar membro | Dono ou administrador |
| Remover membro | Dono ou administrador. Cada membro também pode sair sozinho. O dono não pode ser removido |
| Listar usuários e mudar papéis | Só administrador. Ninguém muda o próprio papel |

**Contra acesso a dados de outros projetos (CWE-639)**

- Toda consulta de ativo, achado e evidência inclui o `projectId` no filtro. Sem isso, um membro do projeto A poderia ler ou apagar dados do projeto B só trocando o ID na URL.
- Ao ligar um achado a um ativo ou a um responsável, o servidor confere que ambos pertencem ao mesmo projeto.
- Uma evidência só é entregue se pertencer ao achado e o achado pertencer ao projeto da URL.

**Contra preenchimento de campos indevidos (CWE-915)**

- Os schemas de entrada só aceitam os campos permitidos. Status, autor do achado, papel do usuário e projeto nunca vêm do cliente: o autor sai da sessão, o projeto sai da URL, o status só muda pelo endpoint próprio e o papel só muda pela rota de administrador.

**Integridade do fluxo de status**

- O servidor valida cada transição de status contra uma tabela de mudanças permitidas, então não dá para pular etapas por uma chamada direta à API.
- A mudança de status e o registro no histórico acontecem numa única transação, e a atualização só vale se o status ainda for o que foi lido. Se alguém mudou antes, a resposta é 409.

**No front:** as rotas protegidas e os botões escondidos por papel são só experiência de uso. Quem decide é sempre a API, e cada regra acima é testada nela, inclusive com chamadas diretas que o front nunca faria.

**Onde:** `backend/src/middlewares/requireProjectAccess.ts` e `requireRole.ts`, os arquivos `*.service.ts` de cada recurso, e os testes `findings.idor.integration.test.ts` e `projects.authorization.integration.test.ts`.

## 5. Validação de entrada e injeção

**O que foi feito**

- Toda rota valida corpo, parâmetros e query com zod antes de chegar ao controller. Isso cobre tipo, tamanho máximo, formato dos UUIDs, valores permitidos de enums e datas.
- A categoria OWASP de um achado só é aceita se existir no catálogo. CWE e CVE são conferidos pelo formato.
- Não há SQL escrito à mão no projeto. Tudo passa pelo Prisma, que usa consultas parametrizadas, inclusive nas buscas por texto (CWE-89).
- Há limites para evitar abuso: corpo JSON de no máximo 100 KB, tamanho de página de no máximo 100 itens, janela de "achados parados" entre 1 e 365 dias e relatório de no máximo 5000 achados.
- O relatório exportado trata o texto dos usuários como dado: o CSV neutraliza células que começam com `=`, `+`, `-` ou `@`, para não virarem fórmula na planilha (CWE-1236), e o Markdown escapa os caracteres especiais.
- O TypeScript roda com `strict`, `noUncheckedIndexedAccess` e `exactOptionalPropertyTypes`, o que pega uma classe de erros antes da execução.

**Por quê:** nenhum dado que vem de fora é confiável. Validar na entrada, de forma centralizada, é mais seguro do que lembrar de validar em cada ponto.

**Sobre XSS (CWE-79):** títulos, descrições, nomes de ativos e o texto do resumo são texto livre guardado no banco. A API só responde JSON e não monta HTML. O front exibe tudo como texto: o React escapa o conteúdo antes de pôr na página, o projeto não usa `dangerouslySetInnerHTML`, e o identificador do ativo (que pode ser uma URL) aparece como texto, não como link clicável, o que evita links `javascript:`. A CSP do front (seção 9) é a camada seguinte: mesmo que um script entrasse na página, o navegador não o executaria.

**Onde:** arquivos `*.schema.ts`, `backend/src/middlewares/validate.ts` e `backend/src/resources/reports/reports.format.ts`.

## 6. Upload de evidências

Arquivo enviado por usuário deve ser tratado como entrada hostil (CWE-434). O fluxo foi pensado assim:

1. A **permissão é conferida antes** de o servidor ler o corpo da requisição.
2. O arquivo é lido **em memória**, com limite de 5 MB, um arquivo por envio e nenhum campo de texto junto.
3. O tipo é descoberto **pelo conteúdo** (os primeiros bytes do arquivo), ignorando a extensão e o tipo informado pelo cliente, que são fáceis de forjar.
4. Só são aceitos PNG, JPEG, WEBP, GIF, PDF e texto puro (UTF-8 sem byte nulo). Um binário sem assinatura conhecida é recusado. SVG, HTML, ZIP e executáveis são recusados de propósito: SVG e HTML podem carregar script.
5. Só depois da validação o arquivo vai ao disco, com um **nome gerado pelo servidor** (UUID mais a extensão validada). O nome enviado pelo usuário nunca é usado como caminho (CWE-22). O código ainda confere que o nome não sai da pasta de uploads, e a gravação falha se o arquivo já existir.
6. As permissões do arquivo no disco são restritas (`640`, e `750` na pasta). No container, a pasta de uploads é a única que o processo consegue gravar.
7. O nome original é limpo (sem pastas, aspas e caracteres de controle) e guardado só para exibição.
8. Cada achado aceita no máximo 10 evidências.

**No download**, o arquivo sai sempre como anexo (`attachment`), com o tipo vindo do conteúdo validado e não da extensão. Os cabeçalhos pedem `Cache-Control: private, no-store` e `Cross-Origin-Resource-Policy: same-site`. Como o arquivo nunca é aberto dentro da página do VulnCase, um PDF ou texto malicioso não roda no contexto da aplicação.

**Limpeza:** se o banco falhar depois de gravar o arquivo, o arquivo é removido. Quando um achado, uma evidência ou um projeto é excluído, os arquivos correspondentes também saem do disco.

**Onde:** `backend/src/resources/evidence/` e `backend/src/lib/storage.ts`.

## 7. Tratamento de erros e vazamento de informação

- Erros inesperados viram uma resposta 500 genérica. O detalhe fica só no log do servidor (CWE-209).
- Erros de validação informam o campo e a mensagem, mas não devolvem o valor que foi enviado.
- O formato de erro é padronizado, e o Helmet remove o cabeçalho que anuncia que o servidor usa Express.
- Rotas inexistentes respondem 404 em JSON, sem página de erro com detalhes do servidor.
- O `/ready` responde só se a API está pronta ou não (200 ou 503), sem dizer qual serviço falhou nem por quê.
- No desligamento (`SIGTERM` ou `SIGINT`), a API para de aceitar conexões, termina as requisições em andamento e fecha o Redis e o banco. Um deploy não corta uma gravação no meio.

**Onde:** `backend/src/middlewares/errorHandler.ts`, `notFound.ts`, `backend/src/routes/index.ts` e `backend/src/main.ts`.

## 8. Configuração e segredos

- As variáveis de ambiente do back são validadas na inicialização com `envalid`. A API não sobe sem `DATABASE_URL`, e um fuso inválido em `APP_TIMEZONE` também impede a subida.
- `SESSION_SECRET` e `CSRF_SECRET` precisam ter pelo menos 32 caracteres. Os valores de desenvolvimento embutidos no código só valem fora de produção: em produção os segredos são obrigatórios, e os do Render são gerados só para ele.
- `COOKIE_SECURE` é verdadeiro por padrão em produção.
- O `.env` está fora do git, e cada projeto traz um `.env.example` só com valores de exemplo. A imagem Docker também não leva o `.env`.
- O `compose.yaml` se recusa a subir se as senhas do banco não estiverem definidas.
- O front não tem segredo nenhum. A única variável dele é `VITE_API_URL`, que é pública: tudo que começa com `VITE_` vai para o código entregue ao navegador.
- Um scanner de segredos (gitleaks) roda antes de cada commit, quando está instalado, e sempre na CI.

**Onde:** `backend/src/utils/getEnv.ts`, `backend/.env.example`, `frontend/.env.example` e `.gitleaks.toml`.

## 9. Cabeçalhos HTTP, CORS e CSP

**Na API**

- O Helmet aplica o conjunto padrão de cabeçalhos de segurança.
- O CORS aceita uma única origem, definida em `CORS_ORIGIN` (a URL do front), com credenciais. Nenhuma outra origem consegue ler respostas autenticadas pelo navegador.

**No front**

O front é servido pela Vercel, e os cabeçalhos ficam no `frontend/vercel.json`:

| Cabeçalho | Valor | Para quê |
| --- | --- | --- |
| `Content-Security-Policy` | veja abaixo | Só deixa a página carregar e executar o que vem do próprio front e falar com a API |
| `X-Content-Type-Options` | `nosniff` | O navegador não "adivinha" o tipo de um arquivo |
| `Referrer-Policy` | `strict-origin-when-cross-origin` | Endereços internos da aplicação não vazam para outros sites |
| `X-Frame-Options` | `DENY` | Impede que a aplicação seja aberta dentro de um iframe (clickjacking, CWE-1021) |
| `Permissions-Policy` | `camera=(), microphone=(), geolocation=()` | Desliga recursos do navegador que a aplicação não usa |

A CSP:

| Diretiva | Valor | Motivo |
| --- | --- | --- |
| `default-src` | `'self'` | Tudo que não está listado abaixo só pode vir do próprio front |
| `script-src` | `'self'` | Só os scripts do build. Nenhum script inline, nenhum `eval` |
| `style-src` | `'self'` | Só o CSS do build |
| `img-src` | `'self' data:` | Imagens e ícones do próprio front |
| `font-src` | `'self'` | A fonte Geist vai junto no build |
| `connect-src` | `'self'` e a URL da API | O `fetch` só fala com a API |
| `object-src` | `'none'` | Sem plugins |
| `base-uri` | `'self'` | Ninguém troca a base dos links relativos |
| `form-action` | `'self'` | Formulários não enviam para outro site |
| `frame-ancestors` | `'none'` | O mesmo do `X-Frame-Options`, na versão da CSP |

O HTTPS é obrigatório nos dois lados: o domínio `.dev` só abre por HTTPS, então o navegador nunca fala com o front ou com a API em texto aberto.

**Onde:** `backend/src/app.ts` e `frontend/vercel.json`.

## 10. Front-end

O front é uma SPA, e toda decisão de segurança que importa fica na API. Mesmo assim, ele tem as suas próprias regras:

- **Nenhuma credencial no navegador além do cookie `httpOnly`.** O token CSRF fica só na memória da página.
- **Texto do usuário sempre como texto.** O React escapa o conteúdo, e o projeto não usa `dangerouslySetInnerHTML` nem monta HTML a partir de dados da API.
- **Controle de acesso como experiência de uso.** O `RequireAuth`, o `RequireRole` e os `permissions.ts` escondem o que o usuário não pode fazer, mas não protegem nada. Se o front errar, a API recusa.
- **Sessão que acaba no meio do uso.** Qualquer 401 da API apaga o usuário do cache e manda para o login, então a tela nunca continua mostrando dados de uma sessão que já não vale.
- **Downloads fora da página.** Relatório e evidências são baixados por links comuns, como anexo. O conteúdo nunca é aberto dentro da aplicação.
- **O que fica guardado no navegador:** a preferência de tema no `localStorage` (`vulncase-theme`) e se o menu lateral está aberto, no cookie `sidebar_state`, que é do próprio componente do shadcn. Nenhum dos dois tem dado sensível. O `sidebar_state` é gravado sem `Secure` e sem `SameSite` e fica no domínio do front, então nunca é enviado para a API.
- **Validação nos formulários** com os mesmos limites do back, para o usuário ver o erro antes do envio. A API valida tudo de novo.
- **Dependências auditadas** como as do back: `npm audit`, revisão de dependências e Dependabot.

**Onde:** `frontend/src/lib/api.ts`, `frontend/src/lib/query-client.ts`, `frontend/src/app/auth-guards.tsx` e `frontend/vercel.json`.

## 11. Infraestrutura

- A imagem de produção é construída em estágios, instala só as dependências de produção (mais o CLI do Prisma, para aplicar as migrations), leva apenas o código compilado e roda com o usuário `node`, sem privilégios de root. O código fica com dono root, em somente leitura para o processo, e a pasta de uploads é a única gravável.
- No `compose.yaml`, o MySQL e o Redis são publicados só em `127.0.0.1` e não ficam acessíveis pela rede.
- No MySQL, o usuário da aplicação tem só as permissões de que ela precisa, e só no banco do VulnCase. Nunca é o `root`.
- A API tem `HEALTHCHECK` no container e no Render, pelo `/ready`.
- Em produção, a API fica atrás do proxy do Render, que termina o HTTPS. O `trust proxy` (seção 1) é o que mantém corretos o IP do cliente e o cookie `secure`.
- As evidências ficam num disco persistente do Render, montado só na API.

**Onde:** `backend/Dockerfile`, `backend/compose.yaml` e o script de inicialização do MySQL.

## 12. Cadeia de suprimentos e ciclo de desenvolvimento

Dependências e processo também são superfície de ataque. Em resumo:

- instalação reprodutível com `npm ci` e `package-lock.json`;
- `npm audit` dos dois projetos na CI e toda segunda-feira, falhando a partir de severidade alta;
- revisão de dependências em cada pull request, também a partir de severidade alta;
- Dependabot semanal para back, front, raiz e GitHub Actions;
- versões fixadas com `overrides` quando uma dependência indireta tem falha conhecida (`effect` no back, por um ReDoS, e `minimatch` no front);
- gitleaks no commit e na CI, CodeQL no GitHub, e testes e cobertura mínima na CI;
- `SECURITY.md` com o caminho para reportar vulnerabilidades por relato privado, e não por issue pública.

Cada etapa e o motivo dela estão em [`secure-sdlc.md`](secure-sdlc.md).

## Relação com o OWASP Top 10

A ligação de cada categoria do OWASP Top 10:2025 com os controles acima, e com os arquivos onde eles estão, fica em [`revisao-owasp.md`](revisao-owasp.md).

## Riscos aceitos

O que o projeto não cobre, de propósito, por ser um protótipo:

- **Limite de tentativas só por IP** e só no login e no cadastro. Não há bloqueio por conta nem limite geral de requisições.
- **Sem trilha de auditoria de segurança:** logins, falhas de permissão e exclusões aparecem só no log de acesso, que não é imutável nem centralizado. Só as mudanças de status têm histórico consultável.
- **Autenticação básica:** não há recuperação de senha, segundo fator nem checagem de senhas vazadas. A política de senha exige apenas o tamanho.
- **Enumeração de e-mails:** o cadastro responde 409 quando o e-mail já existe, decisão explicada em [`revisao-owasp.md`](revisao-owasp.md). A adição de membro avisa quando o usuário não existe, mas só para donos e administradores.
- **CWE e CVE** são conferidos só pelo formato. A categoria OWASP é conferida contra o catálogo.
- **Evidências** sem antivírus e sem criptografia própria. O tipo é conferido, mas o conteúdo de PDFs e textos não é inspecionado. Por isso o download é sempre como anexo.
- **Dados em repouso:** a cifragem do banco e do disco depende dos provedores, não da aplicação.
- **O administrador enxerga todos os projetos**, por desenho.
- **GitHub Actions e imagens Docker** fixadas por versão, e não por hash.