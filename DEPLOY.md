# Deploy

Roteiro para publicar o VulnCase Manager: o front na **Vercel**, a API no **Render** e o MySQL em um provedor à parte. Os dados de preço, plano e limites foram conferidos na documentação de cada serviço em **dezembro de 2026** e mudam com o tempo: confirme nas páginas listadas no fim antes de contratar algo.

```
Navegador ──> app.josivalsalvador.dev   Vercel   (arquivos estáticos do front)
    │
    └───────> api.josivalsalvador.dev   Render   (API, imagem Docker)
                  ├── Redis (Render Key Value, rede interna)
                  └── MySQL (provedor à parte, veja o Passo 1)
```

O front e a API ficam em subdomínios do mesmo domínio: são origens diferentes, mas o mesmo _site_, e por isso o navegador envia o cookie de sessão (`SameSite=Lax`) nas chamadas do front para a API.

## O que cada plano permite

O Render cobra por algumas coisas de que a API precisa. O que a documentação diz:

| Recurso | Plano grátis | Plano pago |
| --- | --- | --- |
| Disco persistente (as evidências enviadas) | Não existe. Os arquivos somem a cada deploy, reinício ou quando o serviço "dorme" | Existe, mas o serviço fica com **uma única cópia** (não escala para várias) e **perde o deploy sem queda**: a cada versão, o Render para a antiga antes de subir a nova |
| Pre-deploy command (as migrações) | Não existe | Existe para serviços web, privados e workers, com limite de 30 minutos |
| Serviço web | Dorme após 15 minutos sem tráfego e leva cerca de 1 minuto para acordar. Há um limite de 750 horas por mês | Fica sempre ligado |
| Key Value (Redis) | Não guarda os dados em disco: ao reiniciar, **todos os dados se perdem** (as sessões e os contadores do limite de tentativas) | Eu não confirmei o que a página diz sobre a persistência nos planos pagos |

Para uma demonstração, o plano grátis funciona, com duas perdas: as evidências enviadas somem a cada reinício e as migrações não podem rodar no pre-deploy (use a alternativa do Passo 3). Para guardar evidências de verdade, a API precisa de um plano pago, por causa do disco.

## Passo 1: o MySQL

**O Render não tem MySQL gerenciado.** Ele só oferece PostgreSQL e Key Value. O pedido de MySQL/MariaDB no quadro de sugestões deles está com o status "em análise", e um funcionário respondeu que a saída é rodar o próprio MySQL em um serviço Docker, sem backup nem manutenção automáticos. A escolha do provedor é sua. O que a pesquisa mostrou:

| Opção | O que é | Custo e limites | Observações |
| --- | --- | --- | --- |
| **MySQL próprio no Render** (serviço privado com Docker e disco) | MySQL 8.4 de verdade | Plano pago (serviço e disco) | Não gerenciado: backup e atualização são seus. Fica na rede privada do Render, sem TLS. O Render tem um repositório de exemplo, `render-examples/mysql` |
| **TiDB Cloud Starter** | Compatível com o MySQL (não é MySQL) | Grátis: 5 GiB de dados, cota mensal de uso, escala a zero quando parado | **Exige TLS.** Eu não testei este projeto nem as migrações nele |
| **Railway** | A página lista MySQL entre os bancos, mas não diz se é MySQL de verdade ou compatível | Plano grátis com US$ 5 de crédito por mês; o serviço dorme sem conexões e para quando o crédito acaba | A página não fala de TLS |
| **Google Cloud SQL, AWS RDS, Azure, DigitalOcean** | MySQL gerenciado de verdade | A partir de cerca de US$ 11 a US$ 15 por mês (comparativo de julho de 2026) | Alguns têm período de teste grátis, de 30 dias a 12 meses |
| **PlanetScale** | Compatível com o MySQL (Vitess) | Sem plano grátis, a partir de US$ 39 por mês | Caro para este projeto |
| **Aiven** | MySQL de verdade | Deixou de ser grátis: não aceita novos serviços grátis desde 6 de novembro de 2026, e os que existem são apagados em 21 de dezembro de 2026. O plano pago mais barato custa US$ 5 por mês | Um comparativo mais antigo ainda a lista como grátis |

Tudo o que o back-end foi testado contra foi MySQL 8.4 (CI) e MariaDB 10.11. Por isso, **o caminho de menor risco é um MySQL de verdade**. Um banco compatível, como o TiDB, pode se comportar diferente nas chaves estrangeiras e nas migrações: se escolher um, rode `prisma migrate deploy` e a suíte de integração contra ele **antes** do dia da apresentação.

Seja qual for o provedor:

1. Crie o banco e um usuário **só da aplicação**, com as mesmas permissões que o `docker/mysql-init/01-app-user.sh` dá no ambiente local (sem as do banco temporário do `migrate dev`):

   ```sql
   CREATE DATABASE vulncase;
   CREATE USER 'vulncase'@'%' IDENTIFIED BY '<senha forte>';
   GRANT SELECT, INSERT, UPDATE, DELETE, CREATE, ALTER, DROP, INDEX, REFERENCES
     ON vulncase.* TO 'vulncase'@'%';
   ```

   Alguns provedores só deixam criar usuários pelo painel. Nesse caso, dê as mesmas permissões por lá e **não use o usuário administrador na API**.

2. A senha vai dentro de uma URL, então use só letras, números e hífen (ou escreva os caracteres especiais em percent-encoding).
3. Monte a `DATABASE_URL`: `mysql://vulncase:<senha>@<host>:<porta>/vulncase`.
4. **Se o provedor exige TLS** (o TiDB exige, e muitos gerenciados também), acrescente `?ssl=true` no fim da URL. O driver da API só usa TLS quando recebe esse parâmetro. Sem ele, a API não conecta e o log mostra `pool failed to retrieve a connection from pool`. Com `ssl=true`, o certificado do servidor é validado contra as autoridades confiáveis do sistema, então funciona com provedores que usam certificado de uma autoridade pública.

   Eu testei isto na API contra um MariaDB que só aceita TLS: sem `ssl` ela não conecta, com `ssl=true` e certificado desconhecido ela recusa, e com `ssl=true` e certificado confiável ela conecta. **Não testei o `prisma migrate deploy` com esse parâmetro**, e a página do Prisma não diz o que a CLI faz com ele. Para a CLI, a página descreve os parâmetros `sslaccept`, `sslcert` e `sslidentity` (o padrão do `sslaccept` é `accept_invalid_certs`). Se o `migrate deploy` reclamar do `ssl=true`, faça um teste só das migrações com esses parâmetros no lugar dele, antes do dia da apresentação.

## Passo 2: o Redis (Key Value do Render)

1. No Render: **New > Key Value**. Escolha a **mesma região** que vai usar na API: a URL interna só funciona dentro da mesma região.
2. Copie a **URL interna** (`redis://...`). Ela é o `REDIS_URL` da API. Pela rede interna a conexão não pede senha por padrão. A URL externa exige TLS, senha e uma lista de IPs permitidos: não use.
3. Os Key Value novos rodam Valkey 8, um fork do Redis 7.2. O limite de tentativas usa scripts Lua, e a página do Render não confirma esse suporte. Por isso a conferência final inclui provocar um `429` (Passo 7).

## Passo 3: a API no Render

**New > Web Service**, ligando o repositório.

| Campo | Valor |
| --- | --- |
| Linguagem | Docker |
| Branch | A branch de produção que você escolher |
| Root Directory | `backend` |
| Dockerfile Path | `./Dockerfile` |
| Região | A mesma do Key Value |
| Health Check Path | `/ready` |
| Disco (plano pago) | Ponto de montagem `/app/uploads`, tamanho conforme o volume de evidências que espera |

- **Root Directory.** O `Dockerfile` copia `package.json` e `prisma/` da pasta `backend`. A página do Render sobre Docker não diz qual é a pasta de contexto do build. Se o build falhar procurando o `package.json`, é o contexto que está errado.
- **Estágio do build.** O Render não deixa escolher o estágio (um funcionário confirmou que não há essa opção) e constrói o `Dockerfile` inteiro. O estágio `production` precisa continuar sendo o **último** do arquivo.
- **Variáveis de ambiente.** O Render também as passa como argumentos do build. O `Dockerfile` não declara nenhum `ARG`, então nada vai parar na imagem. Mesmo assim, não coloque segredos em outros lugares além do painel.

Variáveis de ambiente da API:

| Variável | Valor |
| --- | --- |
| `NODE_ENV` | `production` |
| `CORS_ORIGIN` | `https://app.josivalsalvador.dev`, **exatamente** a origem do front, sem barra no final |
| `COOKIE_SECURE` | `true` |
| `SESSION_SECRET` e `CSRF_SECRET` | Dois valores novos, diferentes entre si, gerados só para a produção: `node -e "console.log(require('crypto').randomBytes(48).toString('hex'))"` |
| `DATABASE_URL` | A do Passo 1 |
| `REDIS_URL` | A URL interna do Passo 2 |
| `TRUST_PROXY` | Comece com `1` e descubra o número certo no Passo 4 |
| `APP_TIMEZONE` | `America/Manaus` (é o padrão; só preencha para mudar) |

Não defina `PORT`: o Render define `10000` e a API lê esse valor. Também não defina `UPLOAD_DIR`: a imagem já usa `/app/uploads`, e o disco precisa ser montado exatamente nesse caminho.

**Migrações.** Elas têm de rodar antes de a nova versão subir:

- **Plano pago:** no campo **Pre-Deploy Command**, use `node_modules/.bin/prisma migrate deploy`. O Render roda esse comando depois do build e antes do deploy, em outra instância, com limite de 30 minutos. Ele **não enxerga o disco**, e isso não atrapalha, porque a migração só fala com o banco.
- **Sem pre-deploy:** o campo **Docker Command** do serviço pode trocar o comando de partida da imagem pelo mesmo que o `compose.yaml` usa: `sh -c "node_modules/.bin/prisma migrate deploy && exec node dist/main.js"`. Não confirmei esse campo na documentação do Render.
- **Da sua máquina:** `env DATABASE_URL='mysql://...' npx prisma migrate deploy`, se o banco aceitar conexões da internet. Um MySQL na rede privada do Render não aceita.

**Desligamento.** O Render manda `SIGTERM` e, passados 30 segundos (o padrão, que vai até 300), manda `SIGKILL`. A API encerra em até 8 segundos, então cabe folgado.

## Passo 4: descobrir o `TRUST_PROXY`

O Render coloca proxies na frente da API, e o IP do cliente chega no cabeçalho `X-Forwarded-For`. O limite de tentativas de login usa esse IP, e o número em `TRUST_PROXY` diz quantos proxies o Express deve confiar. **A documentação do Render não diz quantos são.** Um relato de 2024 no quadro de sugestões deles diz que o proxy **acrescenta** ao cabeçalho que o cliente mandou, em vez de trocá-lo, e um usuário da comunidade escreveu que `3` devolveu o IP real no app dele (sem confirmação do Render de que esse número vale para todos). Por isso o valor não pode ser chutado:

- **Baixo demais**: a API enxerga o IP de um proxy no lugar do IP do cliente, e todos os usuários passam a dividir o mesmo contador de tentativas.
- **Alto demais**: a API passa a confiar em um valor que o próprio cliente pode forjar, e quem quiser burla o limite trocando o cabeçalho.

Eu testei a regra contra a API de verdade, com um cabeçalho montado `X-Forwarded-For: 9.9.9.9, 5.5.5.5, 6.6.6.6` (o primeiro valor é o que o cliente forjou) e conexão direta de `127.0.0.1`. O IP que a API registrou no log, para cada `TRUST_PROXY`:

| `TRUST_PROXY` | IP registrado |
| --- | --- |
| `0` | `127.0.0.1` (ignora o cabeçalho) |
| `1` | `6.6.6.6` |
| `2` | `5.5.5.5` |
| `3` | `9.9.9.9` (o valor forjado pelo cliente) |

O primeiro campo de cada linha do log de acesso da API é esse IP. Para achar o número certo no Render:

1. Suba a API com `TRUST_PROXY=1`.
2. Descubra o seu IP público (`curl -4 -s https://api.ipify.org`, ou qualquer site de "qual é o meu IP").
3. Faça uma chamada: `curl -4 -s https://api.josivalsalvador.dev/health`.
4. Na aba **Logs** do serviço, veja a linha dessa chamada: o primeiro campo tem de ser o **seu IP**. Se não for, aumente o `TRUST_PROXY` em 1, espere o serviço reiniciar e repita.
5. Com o número que acertou, prove que o cabeçalho forjado não passa: `curl -4 -s -H "X-Forwarded-For: 1.2.3.4" https://api.josivalsalvador.dev/health`. A linha do log tem de continuar mostrando o **seu IP**, e não `1.2.3.4`. Se aparecer `1.2.3.4`, o número está alto demais: use o anterior.

O `TRUST_PROXY` também decide se o cookie de sessão sai: com `COOKIE_SECURE=true`, o `express-session` só envia o cookie `Secure` se enxergar a conexão como HTTPS, e atrás do Render isso depende de confiar no proxy. Com o padrão `0`, o login responde 200, mas a sessão não persiste. Eu testei o lado que funciona: com `TRUST_PROXY=1` e `X-Forwarded-Proto: https`, o cookie sai com `Secure` e `HttpOnly`.

## Passo 5: o front na Vercel

1. **Add New > Project**, ligando o repositório.
2. **Root Directory**: `frontend`. A Vercel detecta o Vite sozinha (comando `npm run build`, pasta `dist`).
3. Em **Environment Variables**, defina `VITE_API_URL=https://api.josivalsalvador.dev` (sem barra no final). O Vite grava esse valor **na hora do build**: se mudar depois, é preciso fazer um novo deploy.
4. O `frontend/vercel.json` já traz o fallback das rotas e os cabeçalhos de segurança. O `connect-src` da CSP precisa ser **igual** à `VITE_API_URL`. Se um dos dois mudar, o navegador bloqueia as chamadas à API.
5. Em **Settings > Domains**, adicione `app.josivalsalvador.dev` e crie no DNS o registro que a própria Vercel mostrar.

## Passo 6: os domínios

1. No Render, em **Settings > Custom Domains** da API, adicione `api.josivalsalvador.dev` e crie o registro DNS que o painel mostrar. O certificado HTTPS é emitido sozinho.
2. Se escolher outro domínio ou outro nome de subdomínio, atualize em conjunto: `CORS_ORIGIN` (API), `VITE_API_URL` (Vercel) e o `connect-src` do `frontend/vercel.json`.

## Passo 7: o primeiro administrador e a conferência

Em produção não há seed. Todo cadastro começa como analista, então o primeiro administrador é promovido direto no banco:

1. Cadastre-se pelo front.
2. No banco (por um cliente MySQL com TLS, como `mysql --ssl-mode=REQUIRED`, ou pelo painel do provedor):

   ```sql
   UPDATE `User` SET role = 'ADMIN' WHERE email = 'seu-email@exemplo.com';
   ```

Depois confira, nesta ordem:

| Conferência | Resultado esperado |
| --- | --- |
| `curl -i https://api.josivalsalvador.dev/ready` | `200` e `{"status":"ready"}` |
| Abrir `https://app.josivalsalvador.dev` e entrar | O login funciona. No DevTools, o cookie de sessão tem `Secure`, `HttpOnly` e `SameSite=Lax`, e existe o `__Host-vulncase.csrf` |
| Console do navegador | Sem violações de CSP |
| `curl -sI https://app.josivalsalvador.dev` | Os cabeçalhos do `vercel.json` (CSP, `X-Frame-Options`, `Referrer-Policy`) |
| Enviar uma evidência e baixar de volta | O arquivo volta igual, como anexo |
| Fazer um novo deploy e baixar a evidência de novo | Continua lá (prova que o disco está montado). Sem disco, ela some |
| Errar a senha 11 vezes seguidas no login | A 11ª resposta é `429` ("Muitas tentativas. Tente novamente mais tarde."). Isso prova que o Redis do Render roda os scripts do limite de tentativas. O bloqueio dura 15 minutos para o seu IP |

## Problemas comuns

| Sintoma | Causa provável |
| --- | --- |
| `pool failed to retrieve a connection from pool` | O banco exige TLS e falta o `?ssl=true`, ou o host, a porta ou a senha da `DATABASE_URL` estão errados |
| Todo mundo toma `429` ao mesmo tempo | `TRUST_PROXY` baixo demais (Passo 4) |
| O login responde 200, mas a sessão não persiste | `TRUST_PROXY=0` com `COOKIE_SECURE=true`, ou o front e a API em _sites_ diferentes (domínios que não compartilham o mesmo domínio principal) |
| Erro de CORS no navegador | `CORS_ORIGIN` diferente da origem do front (barra no final, `http` no lugar de `https`) |
| O navegador bloqueia as chamadas à API | `connect-src` do `vercel.json` diferente da `VITE_API_URL` |
| `403` com "Token CSRF inválido ou ausente" em todo envio | Os cookies não estão sendo enviados: confira `COOKIE_SECURE`, o domínio e o `credentials: "include"` |
| Upload dá erro 500 e o log mostra `EACCES` | O disco foi montado com dono root e o processo roda como `node`. A documentação do Render não diz quem é o dono do ponto de montagem. Se acontecer, a saída é um _entrypoint_ que acerta o dono da pasta e depois troca para o usuário `node` |
| O build falha procurando o `package.json` | O contexto do build não é a pasta `backend` (Passo 3) |
| As evidências somem a cada deploy | O serviço está sem disco (plano grátis) |

## Fontes consultadas (dezembro de 2026)

- Render: [Deploy for Free](https://render.com/docs/free), [How Deploys Work](https://render.com/docs/deploys), [Persistent Disks](https://render.com/docs/disks), [Docker on Render](https://render.com/docs/docker) e [Key Value](https://render.com/docs/key-value).
- Render, comunidade: [MySQL gerenciado](https://community.render.com/t/will-mysql-ever-be-considered-as-a-managed-db-offering/6246), [estágio do Dockerfile](https://community.render.com/t/specify-a-target-build-stage-for-multi-stage-dockerfile/2219), [IP do cliente](https://community.render.com/t/accessing-client-ips-in-a-node-express-app/36282), [quantos proxies](https://community.render.com/t/what-number-of-proxies-sit-in-front-of-an-express-app-deployed-on-render/35981), [pedido de MySQL](https://feedback.render.com/features/p/support-mysql-mariadb) e [X-Forwarded-For](https://feedback.render.com/features/p/send-the-correct-xforwardedfor).
- Vercel: [Vite](https://vercel.com/docs/frameworks/frontend/vite) e [Monorepos](https://vercel.com/docs/monorepos/monorepo-faq).
- MySQL: [MySQL gratuito em 2026](https://fastero.com/blog/free-mysql-database) (1 de dezembro de 2026), [preços de MySQL gerenciado](https://www.bytebase.com/blog/mysql-hosting-options-pricing-comparison/) (julho de 2026) e [Prisma e MySQL](https://www.prisma.io/docs/concepts/database-connectors/mysql).
- express-rate-limit: [Troubleshooting Proxy Issues](https://github.com/express-rate-limit/express-rate-limit/wiki/Troubleshooting-Proxy-Issues).