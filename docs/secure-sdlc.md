# Secure SDLC: segurança no ciclo de desenvolvimento

Um sistema seguro não depende de alguém lembrar de rodar uma checagem. No VulnCase, as verificações de segurança fazem parte do caminho que o código percorre, do commit até o deploy, e rodam sozinhas. Este documento descreve cada etapa desse caminho e o motivo de ela existir.

A ideia que organiza tudo é **barrar o erro o mais cedo e o mais barato possível, e repetir a checagem num lugar que ninguém consegue pular**. Os hooks do Git dão o aviso rápido na máquina da pessoa. A CI no GitHub repete tudo e é a barreira de verdade.

Os controles que a esteira protege estão em [`seguranca.md`](seguranca.md), as ameaças que justificam cada um estão em [`modelagem-de-ameacas.md`](modelagem-de-ameacas.md) e a ligação com o OWASP Top 10:2025 está em [`revisao-owasp.md`](revisao-owasp.md).

## 1. Visão geral

```mermaid
flowchart LR
    A["git commit"] -->|"pre-commit: lint-staged e gitleaks"| B["commit-msg: commitlint"]
    B --> C["git push"]
    C -->|"pre-push: tipos, lint, build e testes"| D["GitHub"]
    D --> E["CI: 4 jobs de qualidade e testes"]
    D --> F["Segurança: auditoria, gitleaks e revisão de dependências"]
    D --> G["CodeQL"]
    E --> H["Pull request: dev"]
    F --> H
    G --> H
    H --> I["Pull request: main"]
    I --> J["Deploy: Vercel e Render"]
    K["Toda segunda: auditoria e Dependabot"] --> D
```

| Quando | Etapa | O que barra |
|--------|-------|-------------|
| Ao commitar | `pre-commit` | Código fora do padrão e segredo no commit |
| Ao commitar | `commit-msg` | Mensagem fora do padrão de commits convencionais |
| Ao dar push | `pre-push` | Erro de tipo, de lint, de formatação, de build ou teste quebrado |
| No GitHub, a cada push na `dev` e a cada pull request | CI e workflow de segurança | O mesmo do `pre-push`, mais dependência vulnerável, segredo no histórico e testes de integração |
| No GitHub, o tempo todo | CodeQL | Padrões inseguros no código |
| Toda segunda-feira | Auditoria agendada e Dependabot | Falha nova descoberta numa dependência que já estava no projeto |

## 2. Antes do commit (Husky)

Os hooks ficam em `.husky/` e são instalados sozinhos quando alguém roda `npm install` na raiz (o script `prepare` chama o Husky).

### `pre-commit`

1. **`lint-staged`**: nos arquivos que entraram no commit, roda o ESLint com correção automática e o Prettier. Cobre `backend/src/` e todo o `frontend/`. Só os arquivos do commit são tocados, então a checagem leva segundos.
2. **`gitleaks`**: varre o que foi adicionado ao commit atrás de chaves, tokens e senhas. Se o `gitleaks` não está instalado na máquina, o hook avisa e segue em frente.

**Por que existe:** um segredo que entra no histórico do Git é difícil de tirar. Apagar o arquivo no commit seguinte não adianta, porque o histórico guarda tudo. Barrar na hora do commit é o único momento em que o custo é zero. Como o hook depende de o `gitleaks` estar instalado, a CI repete a varredura (seção 5).

### `commit-msg`

Valida a mensagem com o `commitlint`, no padrão de commits convencionais: `tipo(escopo): descrição`, como `feat(frontend): adiciona a lista de achados`. Os escopos esperados estão em `commitlint.config.js`: `backend`, `frontend`, `deps`, `ci`, `husky`, `docker`, `docs` e `prisma`. Um escopo fora da lista gera só um aviso. A estrutura do tipo e da descrição é obrigatória.

**Por que existe:** o histórico do repositório é a trilha de auditoria do código. Com mensagens padronizadas dá para saber o que mudou, onde e de que tipo, e achar rápido a mudança que mexeu num controle de segurança. O Dependabot usa os prefixos `chore(deps)` e `ci`, que o padrão já aceita.

## 3. Antes do push (`pre-push`)

Roda, em blocos separados, o que a CI vai rodar de qualquer jeito:

- **Back-end:** `prisma generate`, checagem de tipos, lint, formatação, build e os testes unitários.
- **Front-end:** checagem de tipos, lint, formatação, build e todos os testes.

**Por que existe:** o erro aparece na máquina da pessoa, em minutos, e não depois de uma volta na CI. Os testes de integração do back ficam só na CI, porque precisam de MySQL e Redis.

**O limite:** um hook pode ser pulado (`git commit --no-verify`, por exemplo). Por isso ele é conveniência, e a barreira de verdade é a CI.

## 4. Integração contínua (`ci.yml`)

Roda a cada push na `dev` e a cada pull request para a `dev` ou para a `main`. São quatro jobs em paralelo, e os nomes abaixo são os que aparecem como checks do pull request:

| Job | O que faz |
|-----|-----------|
| **Back-end - Qualidade** | `npm ci`, `prisma generate`, tipos, lint, formatação e build |
| **Back-end - Testes** | Sobe MySQL 8.4 e Redis 8 como serviços e roda todos os testes (unitários e de integração), com cobertura |
| **Front-end - Qualidade** | `npm ci`, tipos, lint, formatação e build |
| **Front-end - Testes** | Roda os testes com cobertura |

Os dois projetos têm um mínimo de cobertura. Se ela cair abaixo dele, a CI quebra. Ficam fora do cálculo o código gerado (`src/generated` no back e `src/components/ui` no front), o apoio aos testes e os arquivos de teste.

**Como a própria CI foi configurada com segurança:**

- **Permissão mínima.** O workflow só pode ler o repositório (`permissions: contents: read`).
- **Sem credencial sobrando.** O checkout usa `persist-credentials: false`, então o token do GitHub não fica gravado no disco do runner para os passos seguintes.
- **Instalação reprodutível.** `npm ci` instala exatamente o que está no `package-lock.json`, sem resolver versões de novo.
- **Mesma versão de Node da produção.** A CI usa Node 24, como o Docker.
- **Valores falsos para o banco.** A `DATABASE_URL` da CI aponta para bancos que só existem durante o job. Nenhum segredo real entra na CI.
- **Tempo limitado e sem rodadas repetidas.** Cada job tem `timeout-minutes`, e uma rodada nova no mesmo branch cancela a anterior.

**Por que existe:** é a barreira que ninguém contorna. Ela repete o que o `pre-push` faz e acrescenta o que só roda com os serviços de verdade, como os testes de integração: autenticação, limite de tentativas, permissões e IDOR, upload, transições de status.

## 5. Segurança na CI (`security.yml`)

Roda nos mesmos momentos da CI e também **toda segunda-feira, às 06:00 UTC**. Tem três jobs:

| Job | O que faz | Por que existe |
|-----|-----------|----------------|
| **Auditoria de dependências** (back e front) | `npm audit --omit=dev --audit-level=high` em cada projeto | Falha se uma dependência de produção tem vulnerabilidade conhecida de severidade alta ou crítica. As ferramentas só de desenvolvimento ficam fora, porque não vão para o código entregue |
| **Segredos (gitleaks)** | Varre os commits do push e do pull request (o checkout traz o histórico completo para isso) | Pega o que o hook local deixou passar, seja por falta do `gitleaks` na máquina, seja por commit feito com `--no-verify` |
| **Revisão de dependências** | Só em pull requests: compara as dependências antes e depois da mudança | Barra o pull request que *introduz* uma dependência com falha de severidade alta, antes de ela entrar na `dev` |

**Por que a execução semanal:** vulnerabilidades novas aparecem em dependências que já estavam no projeto, sem ninguém ter mexido em código. Sem a rodada agendada, a falha só seria vista no próximo commit, que pode demorar semanas.

O `.gitleaks.toml` usa as regras padrão do `gitleaks`. Só são liberados, por caminho, os arquivos com senhas falsas de teste e de demonstração (`backend/src/test/helpers.ts`, `backend/src/seed/seed.data.ts` e os arquivos `*.test.ts` e `*.test.tsx`). A liberação é estreita de propósito: se ela fosse larga, um segredo de verdade em qualquer lugar passaria.

## 6. Dependências

O código de terceiros é a maior parte do que roda no sistema. Por isso as dependências têm quatro camadas de controle:

1. **`package-lock.json` e `npm ci`.** Todo mundo, e a CI, instala as mesmas versões, com a mesma integridade verificada.
2. **Dependabot semanal** (`.github/dependabot.yml`), para o back, o front, a raiz (Husky, commitlint e lint-staged) e as GitHub Actions. Os pull requests dele vão direto para a `dev` e passam pela CI como qualquer outro. As atualizações *minor* e *patch* vêm agrupadas num único pull request por projeto, para não gerar ruído. As *major* vêm separadas, para serem avaliadas uma a uma, já que são as que podem quebrar algo.
3. **Auditoria e revisão de dependências** (seção 5), que olham as vulnerabilidades conhecidas.
4. **`overrides` para falhas em dependências indiretas.** Quando a falha está numa dependência de uma dependência e o pacote de cima ainda não atualizou, a versão corrigida é fixada no `package.json`: o `effect` no back (por causa de um ReDoS) e o `minimatch` no front. Cada override precisa ser reavaliado quando o pacote de cima for atualizado.

**Por que existe:** atualizar com frequência e em pedaços pequenos é mais seguro e mais barato do que atualizar tudo de uma vez depois de um ano, e o Dependabot transforma isso numa rotina.

## 7. Análise estática

- **TypeScript estrito.** O back usa `strict`, `noUncheckedIndexedAccess` e `exactOptionalPropertyTypes`. O front usa `strict`, `noUnusedLocals` e `noUnusedParameters`. O compilador pega, antes de rodar, uma classe de erros que viraria falha em produção: valor possivelmente indefinido, campo opcional tratado como obrigatório.
- **ESLint** nos dois projetos, com as regras recomendadas do JavaScript e do `typescript-eslint`, e as do React Hooks no front.
- **CodeQL.** O GitHub analisa o código atrás de padrões inseguros conhecidos (injeção, uso inseguro de dados, entre outros), e os alertas aparecem na aba **Security** do repositório. Ele é ativado nas configurações do repositório, e por isso não há arquivo dele em `.github/workflows/`. Os alertas que apareceram foram corrigidos.
- **Prettier** nos dois projetos, para o código ter um único formato e a revisão se concentrar no que importa.

**Por que existe:** a análise estática acha, sem executar o sistema, os erros que uma revisão humana deixa passar por cansaço. O CodeQL cobre o que o ESLint não olha: fluxo de dados suspeito.

## 8. Testes como controle de segurança

Teste de segurança é aquele que falha quando o controle some. Por isso, além dos testes de funcionalidade, existem testes dedicados a:

- **Controle de acesso e IDOR:** `findings.idor.integration.test.ts` e `projects.authorization.integration.test.ts`, que tentam ler e alterar dados de outro projeto e de outro papel.
- **Limite de tentativas e autenticação:** login, cadastro, sessão e CSRF.
- **Upload:** tipo pelo conteúdo, tamanho, nome do arquivo e permissão antes da leitura do corpo.
- **Validação:** os schemas, com valores válidos e inválidos, inclusive a senha contada em bytes.
- **Fluxo de status:** a tabela de transições e a corrida que resulta em 409.
- **Front:** o cliente da API e o CSRF, a sessão, as rotas protegidas por login e por papel, e os formulários.

Os testes de integração usam MySQL e Redis de verdade, e não simulações. Um controle de acesso testado contra um banco falso não prova nada. Os detalhes estão em [`arquitetura.md`](arquitetura.md).

## 9. Revisão e fluxo de branches

- Cada mudança nasce numa branch de trabalho (como `feat/frontend`) e entra na `dev` por **pull request**. O Dependabot também abre os pull requests dele contra a `dev`.
- A `dev` entra na `main` por pull request, com merge normal. Só a versão mais recente da `main` recebe correções de segurança (`SECURITY.md`).
- Os checks da CI e do workflow de segurança rodam em todo pull request. Se o repositório tiver uma regra de proteção de branch que exija checks, ela deve usar os nomes da seção 4 e da seção 5.

**O que conferir ao revisar um pull request.** A revisão de código segura é humana e parte da modelagem de ameaças. As perguntas que valem em toda revisão:

- **Rota nova:** tem `requireAuth`, `requireProjectAccess` (se é de projeto) e `requireRole` (se escreve)? A entrada passa por um schema do zod? A consulta filtra pelo `projectId`?
- **Campo de texto novo:** o front mostra como texto? Nunca como HTML nem como link montado a partir do dado.
- **Upload ou download novo:** o tipo vem do conteúdo? O arquivo sai como anexo?
- **Dependência nova:** é mesmo necessária? Está mantida? Passou na revisão de dependências?
- **Variável ou segredo novo:** está no `.env.example` só com valor de exemplo? Está validada em `getEnv.ts`? O valor é de verdade secreto, e então fica fora do front (tudo que começa com `VITE_` vai para o navegador)?
- **Mensagem de erro nova:** diz o que o usuário precisa saber e nada além disso?

Se a mudança altera a superfície de ataque, a [`modelagem-de-ameacas.md`](modelagem-de-ameacas.md) e a [`revisao-owasp.md`](revisao-owasp.md) são atualizadas no mesmo pull request.

## 10. Do código ao ar

O deploy usa o que a esteira aprovou. O que protege essa etapa:

- **Imagem de produção enxuta:** build em estágios, só dependências de produção, usuário `node` sem privilégios de root e `HEALTHCHECK` em `/ready`.
- **Migrations antes da versão:** `prisma migrate deploy` roda antes de cada versão da API subir, então o banco e o código nunca ficam fora de sincronia.
- **Segredos só no provedor:** os segredos de produção (`SESSION_SECRET`, `CSRF_SECRET`, `DATABASE_URL` e os demais) são configurados no Render e gerados só para ele. Não passam pela CI nem pelo repositório.
- **Headers de segurança do front:** a CSP e os demais cabeçalhos viajam com o próprio build, no `frontend/vercel.json`.
- **HTTPS nas duas pontas,** e `TRUST_PROXY` com o número de proxies, para o IP real e o cookie `secure` funcionarem atrás do proxy do Render.

A lista de variáveis e a configuração de cada serviço estão em [`arquitetura.md`](arquitetura.md).

## 11. Quando algo dá errado

- **Segredo vazado:** considerar comprometido. A primeira ação é trocar o segredo (nova chave, nova senha, sessões encerradas), e só depois limpar o histórico. Apagar o arquivo não resolve, porque o Git guarda o que já foi commitado.
- **Vulnerabilidade em dependência:** o aviso vem da auditoria, do pull request do Dependabot ou do alerta do GitHub. Atualiza-se a dependência e, se o pacote de cima ainda não corrigiu, usa-se um `overrides`.
- **Vulnerabilidade no próprio VulnCase:** quem encontrar deve reportar pelo relato privado do GitHub, como diz o `SECURITY.md`: aba **Security**, **Report a vulnerability**. Nunca em issue pública. A confirmação de recebimento vem em até 7 dias.
- **Decisão de aceitar um risco:** fica escrita, com o motivo e as mitigações. O exemplo é o cadastro que responde 409 (veja [`revisao-owasp.md`](revisao-owasp.md)).

## 12. O que a esteira não cobre

O VulnCase é um protótipo, e a esteira tem limites conhecidos:

- **Não há teste dinâmico de segurança automatizado** (DAST) nem pentest. Os testes de integração cobrem os controles, mas não procuram falhas desconhecidas.
- **GitHub Actions e imagens Docker** fixadas por versão, e não por hash. Um hash protegeria contra uma versão republicada com código malicioso.
- **A auditoria da CI olha só as dependências de produção** e só barra severidade alta ou crítica. Falhas moderadas aparecem como pull request do Dependabot, mas não quebram a CI.
- **Não há inventário de componentes (SBOM)** nem assinatura da imagem Docker.
- **Os hooks podem ser pulados** localmente. A CI cobre isso, mas só depois do push.
- **O `gitleaks` e o CodeQL podem errar,** para mais ou para menos. A liberação de falsos positivos fica restrita aos arquivos de senhas falsas, listados no `.gitleaks.toml`.