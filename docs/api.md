# API

A API responde sempre em JSON, exceto nos downloads (relatório e evidências). No desenvolvimento ela roda em `http://localhost:3333`. Em produção, fica no subdomínio da API em `josivalsalvador.dev`, sempre por HTTPS.

A lista foi levantada a partir do código. Se algo parecer diferente, vale o código.

## Como usar

### Autenticação e CSRF

A autenticação é por sessão, com um cookie (`sid`). Em todas as chamadas o cliente precisa enviar os cookies (no `fetch`, `credentials: "include"`). No navegador, só a origem do front (`CORS_ORIGIN`) consegue ler as respostas.

Qualquer requisição que não seja `GET` (inclusive `POST /auth/login` e `POST /auth/register`) exige um token CSRF:

1. Chame `GET /csrf-token`. A resposta é `{ "csrfToken": "..." }`, e a API também grava um cookie de CSRF.
2. Envie esse token no cabeçalho `x-csrf-token` em cada `POST`, `PATCH` e `DELETE`.
3. O token é amarrado ao usuário da sessão, então **peça um token novo depois do login e depois do logout**. Um token pedido antes de logar deixa de valer.

Sem o token, a resposta é 403 com "Token CSRF inválido ou ausente".

### Papéis e permissões

| Termo | Significado |
| --- | --- |
| Logado | Qualquer usuário autenticado |
| Membro | Usuário que participa do projeto (o administrador conta como membro de todos) |
| Escrita | Papel `ADMIN` ou `ANALYST`. O papel `VIEWER` só lê |
| Dono | Quem criou o projeto |
| Administrador | Papel `ADMIN` |

Quem não é membro de um projeto recebe 404, como se o projeto não existisse.

### Formatos gerais

**Paginação.** As listagens aceitam `page` (padrão 1) e `pageSize` (padrão 10, máximo 100) e respondem:

```json
{
  "data": [],
  "meta": { "page": 1, "pageSize": 10, "total": 0, "totalPages": 0 }
}
```

**Erros.** Sempre neste formato, com `details` presente só quando há problemas por campo:

```json
{
  "error": "Dados inválidos",
  "details": [{ "field": "title", "message": "..." }]
}
```

| Código | Quando acontece |
| --- | --- |
| 400 | Dados inválidos ou JSON malformado |
| 401 | Não autenticado, ou e-mail ou senha incorretos |
| 403 | Sem permissão ou token CSRF inválido |
| 404 | Recurso não encontrado, ou projeto de que o usuário não participa |
| 409 | Conflito (e-mail já cadastrado, transição de status inválida, limite de evidências, entre outros) |
| 413 | Arquivo ou corpo da requisição grande demais |
| 415 | Tipo de arquivo não permitido |
| 422 | Projeto grande demais para gerar relatório ou resumo |
| 429 | Muitas tentativas de login ou cadastro |
| 500 | Erro interno |
| 503 | API sem acesso ao banco ou ao Redis (só no `/ready`) |

## Geral

| Rota | Quem pode | O que faz |
| --- | --- | --- |
| `GET /health` | Qualquer um | Responde `{ "status": "ok" }` se o processo está de pé, sem consultar nada |
| `GET /ready` | Qualquer um | Confere o MySQL e o Redis. Responde 200 se os dois respondem e 503 se algum falha |
| `GET /csrf-token` | Qualquer um | Entrega o token CSRF |

O `/ready` é o endereço usado pelo healthcheck do container e pelo Render.

## Autenticação (`/auth`)

| Rota | Quem pode | O que faz |
| --- | --- | --- |
| `POST /auth/register` | Qualquer um | Cria a conta. Devolve 201 com o usuário |
| `POST /auth/login` | Qualquer um | Inicia a sessão. Devolve o usuário |
| `POST /auth/logout` | Qualquer um | Encerra a sessão. Devolve 204 |
| `GET /auth/me` | Logado | Devolve o usuário da sessão |

- **Cadastro:** corpo com `fullname` (2 a 100 caracteres), `email` e `password` (no mínimo 8 caracteres e no máximo **72 bytes**). O limite é em bytes porque o bcrypt só considera os primeiros 72 bytes, e acentos e emojis ocupam mais de um. Toda conta nova começa como `ANALYST`.
- **Login:** corpo com `email` e `password` (até 72 caracteres). Toda senha aceita no cadastro cabe nesse limite.
- O e-mail é normalizado (sem espaços nas pontas e em minúsculas) nos dois.
- O usuário devolvido tem `id`, `email`, `fullname` e `role`.
- **Limite de tentativas:** 10 logins com falha a cada 15 minutos e 10 cadastros por hora, por IP. Logins bem-sucedidos não contam. Os contadores ficam no Redis. Passou do limite, a resposta é 429.
- O cadastro responde 409 quando o e-mail já existe. É uma decisão consciente, explicada em [`revisao-owasp.md`](revisao-owasp.md).

## Usuários (`/users`)

| Rota | Quem pode | O que faz |
| --- | --- | --- |
| `GET /users` | Administrador | Lista os usuários, em ordem de nome. Filtros: `search` (nome ou e-mail) e `role` |
| `PATCH /users/:userId/role` | Administrador | Muda o papel de um usuário |

- Cada usuário da lista traz `id`, `fullname`, `email`, `role` e `createdAt`. O hash da senha nunca sai da API.
- Corpo da mudança de papel: `{ "role": "VIEWER" }`, com `ADMIN`, `ANALYST` ou `VIEWER`.
- Ninguém muda o próprio papel (409). Usuário inexistente dá 404.
- A mudança vale na próxima requisição do usuário, porque a API recarrega o papel a cada requisição.

## Projetos (`/projects`)

| Rota | Quem pode | O que faz |
| --- | --- | --- |
| `GET /projects` | Logado | Lista os projetos do usuário (o administrador vê todos). Aceita `search` |
| `POST /projects` | Escrita | Cria um projeto. O criador vira dono e membro |
| `GET /projects/:projectId` | Membro | Detalha o projeto |
| `PATCH /projects/:projectId` | Membro com escrita | Edita nome e descrição |
| `DELETE /projects/:projectId` | Dono ou administrador, com escrita | Exclui o projeto, com ativos, achados e evidências |

Corpo de criação: `name` (3 a 120 caracteres) e `description` (opcional, até 2000). A edição aceita qualquer um dos dois campos.

## Ativos (`/projects/:projectId/assets`)

| Rota | Quem pode | O que faz |
| --- | --- | --- |
| `GET /` | Membro | Lista os ativos. Filtros: `type` e `search` |
| `POST /` | Membro com escrita | Cria um ativo |
| `GET /:assetId` | Membro | Detalha o ativo |
| `PATCH /:assetId` | Membro com escrita | Edita o ativo |
| `DELETE /:assetId` | Membro com escrita | Exclui o ativo. Os achados dele ficam sem ativo |

Corpo: `name` (2 a 120), `type` (`WEB`, `MOBILE`, `NETWORK` ou `CODE`) e `identifier` (opcional, até 255, como URL, IP ou repositório).

## Membros (`/projects/:projectId/members`)

| Rota | Quem pode | O que faz |
| --- | --- | --- |
| `GET /` | Membro | Lista os membros, com paginação |
| `POST /` | Dono ou administrador | Adiciona um membro pelo e-mail |
| `DELETE /:userId` | Dono ou administrador, ou o próprio membro | Remove o membro. O dono não pode ser removido |

- Corpo de `POST`: `{ "email": "..." }`. Responde 404 se o e-mail não tiver conta e 409 se a pessoa já for membro.
- Cada item da lista tem `userId`, `fullname`, `email`, `role`, `isOwner` e `joinedAt`.
- Quando um membro sai, os achados sob responsabilidade dele ficam sem responsável.

## Achados (`/projects/:projectId/findings`)

| Rota | Quem pode | O que faz |
| --- | --- | --- |
| `GET /` | Membro | Lista os achados, com filtros |
| `POST /` | Membro com escrita | Registra um achado. Ele nasce com status `OPEN` |
| `GET /duplicates` | Membro | Procura possíveis duplicatas de um achado que ainda vai ser registrado |
| `GET /:findingId` | Membro | Detalha o achado |
| `PATCH /:findingId` | Membro com escrita | Edita o achado (não altera o status) |
| `POST /:findingId/archive` | Quem registrou, dono ou administrador, com escrita | Arquiva o achado, com um motivo. Ele sai das listas e dos números, mas guarda histórico e evidências |
| `POST /:findingId/restore` | Quem registrou, dono ou administrador, com escrita | Restaura um achado arquivado |
| `DELETE /:findingId` | Administrador | Exclui o achado de vez, com evidências e histórico. No dia a dia, arquive |
| `PATCH /:findingId/status` | Membro com escrita | Muda o status, respeitando as transições permitidas. Algumas mudanças exigem justificativa |
| `GET /:findingId/history` | Membro | Lista o histórico de status, do mais antigo ao mais novo, com paginação |

**Filtros da listagem:** `severity`, `status`, `assigneeId`, `assetId`, `search` (no título), `overdue=true` (só os vencidos) e `staleDays=N` (só os abertos há mais de N dias, de 1 a 365) e `archived=true` (só os arquivados; sem ele, a lista traz só os ativos). A ordem é da severidade mais grave para a menos grave e, dentro da mesma, os mais novos primeiro.

**Corpo de criação:**

```json
{
  "title": "SQL Injection no login",
  "description": "O campo de e-mail aceita aspas e altera a consulta.",
  "severity": "HIGH",
  "remediation": "Usar consultas parametrizadas.",
  "owaspCategory": "A05:2025",
  "cwe": "CWE-89",
  "cve": null,
  "dueDate": "2026-12-31",
  "assetId": null,
  "assigneeId": null
}
```

- Obrigatórios: `title` (3 a 200 caracteres), `description` (10 a 10000) e `severity`. Os demais são opcionais e podem ser `null`.
- `severity`: `CRITICAL`, `HIGH`, `MEDIUM`, `LOW` ou `INFO`.
- `owaspCategory` precisa existir no catálogo (consulte `GET /catalog/owasp`), da edição 2021 ou 2025. `cwe` segue o formato `CWE-89` e `cve` o formato `CVE-2024-12345`. Os três aceitam minúsculas e são gravados em maiúsculas.
- `dueDate` no formato `AAAA-MM-DD`.
- `assetId` e `assigneeId` precisam pertencer ao mesmo projeto. O responsável tem de ser membro dele.
- A edição aceita qualquer subconjunto desses campos, com pelo menos um.
- Campos fora da lista, como `status` ou o autor, são descartados.

O achado devolvido traz também `asset`, `assignee` e `reporter` (com `id` e nome). A resposta da criação traz ainda `possibleDuplicates`, no formato descrito abaixo.

**Possíveis duplicatas.** `GET /duplicates` recebe `title` (obrigatório) e, opcionalmente, `assetId`, `cwe` e `cve`, e compara com os achados **ainda abertos do mesmo ativo** (sem `assetId`, compara com os que não têm ativo). Responde `{ "data": [...] }` com até 5 itens, do mais provável ao menos provável. Cada item traz:

```json
{
  "finding": {
    "id": "...",
    "title": "SQL Injection na tela de login",
    "severity": "HIGH",
    "status": "OPEN",
    "cwe": "CWE-89",
    "cve": null,
    "createdAt": "2026-11-20T14:03:00.000Z"
  },
  "similarity": 0.67,
  "reasons": ["Mesmo CWE", "Título parecido"]
}
```

Os motivos possíveis são "Mesmo CVE", "Mesmo CWE" e "Título parecido". O aviso não bloqueia nada: o achado é criado do mesmo jeito. A regra está explicada em [`arquitetura.md`](arquitetura.md).

**Mudança de status:** corpo `{ "status": "FIXED" }`. Os valores são `OPEN`, `IN_PROGRESS`, `FIXED`, `VERIFIED`, `ACCEPTED_RISK` e `FALSE_POSITIVE`. Uma transição não permitida (ou para o mesmo status) responde 409 listando as opções válidas. Se outra pessoa mudou o status entre a leitura e a gravação, a resposta também é 409. O mapa de transições está em [`arquitetura.md`](arquitetura.md).

**Justificativa:** o corpo aceita também `note`, de 5 a 1000 caracteres, sem os espaços das pontas. Ela é **obrigatória** ao fechar o achado sem corrigir (`ACCEPTED_RISK` ou `FALSE_POSITIVE`) e ao desfazer um fechamento (sair de `FIXED`, `VERIFIED`, `ACCEPTED_RISK` ou `FALSE_POSITIVE` de volta para `OPEN` ou `IN_PROGRESS`). Sem ela, a resposta é 400. Nas demais mudanças, ela é opcional.

```json
{ "status": "ACCEPTED_RISK", "note": "Risco baixo; revisar no próximo ciclo." }
```

Cada item do histórico traz `action`, `fromStatus`, `toStatus`, `note`, `createdAt` e `changedBy`. O primeiro registro é a criação, com `fromStatus` e `note` nulos. `action` é `STATUS_CHANGE` nas mudanças de status, e `ARCHIVED` ou `RESTORED` no arquivamento e na restauração; nesses dois, `fromStatus` e `toStatus` são iguais, porque o status não muda.

**Arquivamento.** Em vez de excluir, quem registrou o achado, o dono do projeto ou um administrador arquiva, com o corpo `{ "reason": "Registro repetido do XSS da busca." }` (de 5 a 1000 caracteres, obrigatório). O achado arquivado:

- some da listagem padrão, das estatísticas, do relatório, do resumo e da busca de duplicatas;
- continua acessível em `GET /:findingId` e em `GET /?archived=true`, com `archivedAt`, `archiveReason` e `archivedBy`;
- não aceita edição, mudança de status nem evidências novas ou excluídas (409) até ser restaurado.

Restaurar (`POST /:findingId/restore`) aceita um comentário opcional, `{ "note": "..." }`, e devolve o achado às listas com o mesmo status de antes. Arquivar duas vezes, ou restaurar um achado ativo, responde 409. Os dois ficam registrados no histórico.

## Evidências (`/projects/:projectId/findings/:findingId/evidence`)

| Rota | Quem pode | O que faz |
| --- | --- | --- |
| `GET /` | Membro | Lista as evidências do achado |
| `POST /` | Membro com escrita | Envia uma evidência |
| `GET /:evidenceId/download` | Membro | Baixa o arquivo |
| `DELETE /:evidenceId` | Quem enviou, dono ou administrador, com escrita | Exclui a evidência e o arquivo |

- O envio é `multipart/form-data`, com **um** arquivo no campo `file` e nenhum outro campo.
- Limites: 5 MB por arquivo e 10 evidências por achado.
- Tipos aceitos: PNG, JPEG, WEBP, GIF, PDF e texto puro. O tipo é detectado pelo conteúdo, não pela extensão.
- Erros de envio: 400 (sem arquivo, arquivo vazio ou campo errado), 413 (maior que 5 MB), 415 (tipo não permitido) e 409 (limite de 10 atingido).
- A listagem responde `{ "data": [...] }`, com `id`, `originalName`, `mimeType`, `size`, `createdAt` e `uploadedBy` em cada item.
- O download sempre vem como anexo, sem cache (`Cache-Control: private, no-store`).

## Estatísticas

| Rota | Quem pode | O que faz |
| --- | --- | --- |
| `GET /projects/:projectId/stats` | Membro | Números de um projeto |
| `GET /stats` | Logado | Visão geral dos projetos do usuário (o administrador vê todos) |

Os dois aceitam `staleDays` (de 1 a 365, padrão 30), que define a partir de quantos dias um achado aberto conta como "parado".

**Por projeto** devolve: `total`, `open` (abertos), `overdue` (vencidos), `stale` (parados), `staleDays`, `bySeverity`, `openBySeverity`, `byStatus` e `byOwasp` (lista de `{ category, count }` em ordem decrescente). Todas as severidades e status aparecem, mesmo com zero achados.

**Visão geral** devolve `totals` (`total`, `open`, `openCritical`, `overdue`, `stale`, `staleDays`, `bySeverity` e `byStatus`) e `projects`, uma lista com `id`, `name`, `total`, `open`, `openCritical` e `overdue` de cada projeto (até 100, por ordem de nome). Os totais consideram todos os projetos, mesmo se a lista cortar em 100.

"Aberto" é o achado em `OPEN` ou `IN_PROGRESS`. "Vencido" é um achado aberto com prazo anterior a hoje, e "hoje" é o dia no fuso de `APP_TIMEZONE` (padrão `America/Manaus`).

## Relatório e resumo

| Rota | Quem pode | O que faz |
| --- | --- | --- |
| `GET /projects/:projectId/report` | Membro | Baixa o relatório do projeto |
| `GET /projects/:projectId/summary` | Membro | Devolve o resumo automático do projeto |

Os dois são só leitura, então o `VIEWER` também pode usar, e os dois aceitam `staleDays` (de 1 a 365, padrão 30). Um projeto com mais de 5000 achados recebe 422.

**Relatório.** O parâmetro `format` escolhe `md` (Markdown, o padrão) ou `csv`. O arquivo vem como anexo, sem cache, com o nome `relatorio-<projeto>-<AAAA-MM-DD>.<md|csv>`. Ele traz os números do projeto e a lista dos achados, com os mesmos critérios de aberto, vencido e parado das estatísticas. O CSV neutraliza células que começam com `=`, `+`, `-` ou `@`, para não virarem fórmula na planilha, e o Markdown escapa o texto escrito pelos usuários.

**Resumo.** Responde em JSON:

```json
{
  "generatedOn": "2026-12-08",
  "staleDays": 30,
  "text": "Primeiro parágrafo.\n\nSegundo parágrafo.",
  "numbers": {
    "total": 12,
    "open": 5,
    "overdue": 1,
    "stale": 2,
    "bySeverity": { "CRITICAL": 1, "HIGH": 3, "MEDIUM": 4, "LOW": 3, "INFO": 1 },
    "byStatus": { "OPEN": 3, "IN_PROGRESS": 2, "FIXED": 2, "VERIFIED": 3, "ACCEPTED_RISK": 1, "FALSE_POSITIVE": 1 }
  }
}
```

O `text` é montado por template, em parágrafos separados por uma linha em branco. Não há IA: o mesmo projeto gera sempre o mesmo texto. O `generatedOn` é o dia no fuso de `APP_TIMEZONE`.

## Catálogo (`/catalog`)

| Rota | Quem pode | O que faz |
| --- | --- | --- |
| `GET /catalog/owasp` | Logado | Lista as categorias do OWASP Top 10. Filtro opcional `edition` (`2021` ou `2025`) |
| `GET /catalog/cwe` | Logado | Lista os CWE. Filtro opcional `search`, por código (`89` ou `CWE-89`) ou por parte do nome |

As duas respondem `{ "data": [...] }`. Cada categoria OWASP traz `code`, `edition`, `name` (oficial, em inglês) e `namePt` (tradução). Cada CWE traz `code` e `name`. A lista de CWE é uma sugestão: o campo do achado aceita qualquer CWE no formato certo.

## Fora do escopo

O protótipo não tem, de propósito:

- recuperação e troca de senha;
- exclusão de conta e edição do próprio perfil;
- confirmação de e-mail no cadastro.

Esses pontos e o impacto de cada um estão em [`seguranca.md`](seguranca.md).