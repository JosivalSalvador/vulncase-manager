# Status do projeto

> Estado: entrega final, em dezembro de 2026. Este documento compara o enunciado da Trilha 3 com o que foi construído e deve ser atualizado a cada avanço.

O projeto segue a **Trilha 3 (VulnCase)** do Projeto Integrador: uma ferramenta de gestão de achados, riscos e correções. Ele tem duas partes, uma API REST (`backend/`) e uma aplicação web (`frontend/`), e a arquitetura está em [`arquitetura.md`](arquitetura.md).

Em resumo: todos os requisitos mínimos do enunciado estão cobertos, na API e na tela, e as cinco funcionalidades adicionais que o enunciado sugere também foram feitas. A documentação de segurança acompanha o código.

## Requisitos mínimos do enunciado

| Requisito | Situação | Como foi feito |
| --- | --- | --- |
| Cadastro de projeto ou ativo | Feito | CRUD de projetos, com busca e paginação, e de ativos dentro do projeto. O ativo tem tipo (web, mobile, rede ou código) e um identificador livre, como URL, IP ou repositório. Telas: `/projects` e `/projects/:projectId/assets`. API: `backend/src/resources/projects` e `assets`. |
| Cadastro de achados | Feito | Título, descrição, severidade, correção proposta, prazo, ativo, responsável e referências OWASP, CWE e CVE. Dá para listar com filtros e paginação, ver o detalhe, editar, arquivar e restaurar. Arquivar pede um motivo e guarda histórico e evidências; excluir de vez fica só para o administrador. Telas: `/projects/:projectId/findings` e a página do achado. API: `backend/src/resources/findings`. |
| Severidade | Feito | Cinco níveis: crítica, alta, média, baixa e informativa. A listagem vem ordenada da mais grave para a menos grave. Na tela, cada nível tem cor própria com contraste mínimo de 4,5:1 nos dois temas e sempre aparece com o texto, então a cor nunca é a única informação. |
| Status | Feito | Seis estados: aberto, em andamento, corrigido, verificado, risco aceito e falso positivo. As mudanças seguem uma tabela de transições permitidas e cada uma é gravada num histórico, com quem fez. Na tela, o controle de status só oferece as transições válidas, e o histórico aparece na página do achado. |
| Responsável | Feito | O responsável precisa ser membro do projeto. Se o membro sai, os achados dele ficam sem responsável. O formulário do achado lista só os membros do projeto. |
| Descrição da correção proposta | Feito | Campo de correção proposta em cada achado, preenchido no formulário e exibido num bloco próprio na página do achado. |
| Visualização consolidada | Feito | Os endpoints de estatísticas entregam os números prontos, e as telas os mostram. O dashboard geral (`/`) tem quatro indicadores (pendentes de correção, críticos pendentes, vencidos e parados há mais de 30 dias), a atenção prioritária por projeto, o fluxo de resolução (aberto, em correção, aguardando verificação e encerrado), a severidade dos pendentes e os cartões dos projetos, ordenados por necessidade de atenção. A visão geral de cada projeto repete os indicadores e acrescenta os achados prioritários, os pontos de atenção e as categorias OWASP. Achados arquivados ficam fora de todos os números. |

O enunciado também cita, entre as coisas que a ferramenta "pode fazer", o **armazenamento de evidências**. Está pronto: envio, listagem, download e exclusão de evidências na página do achado, com validação do tipo pelo conteúdo do arquivo. São aceitos PNG, JPG, WebP, GIF, PDF e texto puro, até 5 MB cada e no máximo 10 por achado. Quem lê (visualizador) só lista e baixa; quem escreve envia; excluir é de quem enviou, do dono do projeto ou do administrador; num achado arquivado, as evidências ficam só para consulta. A API está em `backend/src/resources/evidence` e a tela em `frontend/src/features/evidence`.

## Funcionalidades adicionais do enunciado

| Adicional | Situação | Observação |
| --- | --- | --- |
| Associação com OWASP, CWE ou CVE | Feito | A categoria OWASP é validada contra um catálogo (Top 10 de 2021 e de 2025). CWE e CVE são validados só pelo formato. O formulário do achado sugere categorias OWASP e CWEs a partir do catálogo, e a API tem endpoints de consulta (`/catalog/owasp` e `/catalog/cwe`). |
| Dashboard simples | Feito | Indicadores de pendentes, críticos, vencidos e parados, fluxo de resolução, severidade dos pendentes e categorias OWASP, na visão geral e em cada projeto. Os indicadores e as barras levam à lista de achados já filtrada. |
| Deduplicação básica | Feito | Ao registrar um achado, a API compara com os achados ainda abertos do mesmo ativo. É duplicata provável quando o CVE é o mesmo, quando o título é parecido, ou quando o CWE é o mesmo e os títulos têm palavras em comum. O formulário mostra o aviso enquanto é preenchido, e o achado só é criado se a pessoa decidir seguir. |
| Exportação de relatório | Feito | Relatório do projeto em CSV ou Markdown, com os números e a lista de achados, baixado pelo painel do projeto. O CSV neutraliza células que virariam fórmula na planilha. |
| Resumo automático dos achados | Feito | Texto curto sobre a situação do projeto, montado por template, exibido no painel do projeto. Não há IA: o mesmo projeto gera sempre o mesmo texto. |

## Além do enunciado

- **Membros do projeto:** adicionar, remover e sair do projeto, com as regras de dono e de administrador.
- **Papéis e usuários:** três papéis (administrador, analista e visualizador) e uma tela de administração (`/admin/users`, só para o administrador) para buscar usuários, filtrar por papel e mudar o papel de cada um. Ninguém muda o próprio papel.
- **Justificativa e arquivamento:** aceitar o risco, marcar falso positivo ou reabrir um achado fechado exige uma justificativa, gravada no histórico. Achados são arquivados, com motivo, em vez de excluídos.
- **Dados de demonstração:** o `npm run seed` do back-end cria quatro usuários e três projetos com ativos e achados, um de cada área do módulo (aplicação web, aplicação móvel e rede), com datas antigas para o "parado" aparecer no painel.
- **Prazo no fuso certo:** o "vencido" usa o dia no fuso de `APP_TIMEZONE` (padrão `America/Manaus`), e não em UTC.
- **Tema claro e escuro** na interface.
- **Esteira de desenvolvimento seguro:** hooks, CI, auditoria de dependências, varredura de segredos, CodeQL e Dependabot, descritos em [`secure-sdlc.md`](secure-sdlc.md).

## Relação com as disciplinas do módulo

O enunciado pede que a ferramenta mobilize pelo menos duas disciplinas e relacione a terceira quando fizer sentido.

- **Projeto e Desenvolvimento de Código Seguro:** senhas com bcrypt, validação de toda entrada com zod, autenticação e autorização por papel e por participação no projeto, sessão em Redis, TypeScript estrito, testes de segurança e uma esteira de CI com auditoria de dependências e varredura de segredos. Também há modelagem de ameaças ([`modelagem-de-ameacas.md`](modelagem-de-ameacas.md)), revisão do OWASP Top 10:2025 ([`revisao-owasp.md`](revisao-owasp.md)) e o documento do ciclo de desenvolvimento seguro ([`secure-sdlc.md`](secure-sdlc.md)).
- **Segurança de Aplicações Web e Móveis:** proteção contra CSRF nas duas pontas, controle de acesso que impede um usuário de alcançar dados de outro projeto (IDOR), upload de arquivos tratado como entrada hostil, proteção contra XSS (o front exibe tudo como texto, sem `dangerouslySetInnerHTML`, e tem CSP), cabeçalhos de segurança, CORS restrito e o OWASP Top 10 como referência dos achados. O tipo de ativo "mobile" permite registrar problemas como armazenamento inseguro e dados sensíveis em log.
- **Segurança de Redes:** a relação é mais leve. O tipo de ativo "rede" permite registrar achados de varredura e de exposição, como o projeto de demonstração da rede de uma filial, mas a ferramenta não faz varredura, o que o enunciado também não espera.

As decisões de segurança estão explicadas em [`seguranca.md`](seguranca.md).

## Qualidade e entrega

| Área | Situação |
| --- | --- |
| Testes do back-end | Unitários (schemas, transições, deduplicação, relatório, resumo, datas e dados do seed) e de integração, por HTTP, com MySQL e Redis de verdade: autenticação, limite de tentativas, permissões e IDOR, transições, histórico, validação, evidências, estatísticas, relatório e resumo |
| Testes do front-end | Vitest e Testing Library: cliente da API e CSRF, sessão, rotas e papéis, formulários e páginas, incluindo evidências e a tela de usuários |
| Resultado da última execução | Em 11/12/2026: back-end com 317 testes (23 arquivos, unitários e de integração) e front-end com 302 testes (43 arquivos), todos passando, 619 no total. Lint, tipos e build sem erros nos dois projetos |
| Cobertura | Medida nos dois projetos, com um mínimo: se cair abaixo dele, a CI quebra |
| Integração contínua | Quatro jobs (qualidade e testes, do back e do front) e um workflow de segurança, também agendado toda segunda-feira |
| Hospedagem | Front-end na Vercel e API no Render, com MySQL e Redis gerenciados, em subdomínios de `josivalsalvador.dev`, sempre por HTTPS |
| Docker | `compose.yaml` com MySQL e Redis para o desenvolvimento, mais a API em container no perfil `app`. A imagem de produção roda como usuário `node` e tem `HEALTHCHECK` em `/ready` |
| Documentação | `README.md` da raiz, do `backend/` e do `frontend/`, e os documentos desta pasta: arquitetura, API, segurança, modelagem de ameaças, revisão OWASP e Secure SDLC |

## Roteiro de demonstração

Este é o roteiro vigente. Guias avulsos que circularam antes (por exemplo, `Guia-VulnCase.pdf` e `Guia-VulnCase.txt`) descrevem uma versão anterior, em que ainda faltavam a interface, as evidências e a mudança de status. Eles ficam só como registro histórico.

Antes de começar, rode o `npm run seed` no `backend/` (veja o [README](../README.md#como-rodar)): ele recria os três projetos de demonstração e imprime a senha de todos os usuários. O seed não roda em produção, de propósito. Os passos foram conferidos no navegador em 11/12/2026, com esses dados. A justificativa obrigatória (fim do passo 4) e o arquivamento (passo 6) foram conferidos pelos testes automatizados nessa rodada.

1. **Visão consolidada.** Entrar como `ana@vulncase.test` (analista). O dashboard mostra os quatro indicadores, a atenção prioritária por projeto, o fluxo de resolução e os cartões dos projetos. O seletor "Todos os projetos" troca o recorte para um projeto só.
2. **Projeto e relatório.** Em **Projetos**, abrir o *Portal do Aluno*. A visão geral mostra os achados prioritários e os pontos de atenção. Em **Exportar relatório**, baixar o relatório em Markdown e em CSV.
3. **Novo achado e duplicata.** Na aba **Achados**, clicar em **Novo achado** e preencher: título "XSS refletido na busca de cursos", uma descrição, severidade **Alta**, ativo **Portal web**, responsável **Bruno Tavares**, CWE `CWE-79` e a correção proposta. Antes de salvar, o formulário avisa que pode ser repetido do "XSS refletido na busca de disciplinas" (mesmo CWE, título parecido). Clicar em **Criar achado**.
4. **Ciclo até "Verificado".** Abrir o achado criado. Em **Mudar o status**, escolher **Em correção**, depois **Corrigido** e depois **Verificado**: o controle só oferece as transições válidas, e cada mudança aparece no **Histórico**. Num outro achado aberto, escolher **Risco aceito** e ver que a justificativa é obrigatória.
5. **Evidências.** Na mesma página, em **Evidências**, clicar em **Enviar arquivo** e escolher uma imagem, um PDF ou um `.txt` de até 5 MB. O arquivo aparece na lista, com tamanho, autor e data. O ícone de download baixa o arquivo como anexo, e o ícone de lixeira pede confirmação antes de excluir. Escolher um `.svg` ou um `.html` mostra a mensagem de tipo não aceito, sem enviar nada.
6. **Arquivamento.** Na lista de achados, marcar **Só arquivados** para ver o achado repetido do seed, com o motivo. **Restaurar** devolve o achado às listas; o arquivamento e a restauração aparecem no histórico.
7. **Acesso de leitura.** Sair e entrar como `carla@vulncase.test` (visualizadora). Ela vê os projetos de que participa, os achados, o histórico e as evidências, e pode baixar os arquivos, mas não tem botões de criar, editar, mudar status, arquivar, enviar ou excluir. O endereço `/admin/users` mostra "Sem permissão". Abrir o endereço de um projeto do qual ela não é membro (o *App Saúde+*) dá 404.
8. **Administração de usuários.** Sair e entrar como `admin@vulncase.test`. No menu, **Usuários** lista as quatro contas, com busca por nome ou e-mail e filtro por papel. Mudar o papel de Bruno para **Leitor**: a tela confirma "Bruno Tavares agora é Leitor.". Voltar para **Analista**. O seletor da própria linha (marcada "Você") fica desabilitado, porque ninguém muda o próprio papel.

## Limitações conhecidas

O que o projeto não cobre, de propósito, por ser um protótipo. Os pontos de segurança estão com mais detalhe em [`seguranca.md`](seguranca.md) e em [`revisao-owasp.md`](revisao-owasp.md).

- **Autenticação básica:** não há recuperação de senha, segundo fator nem checagem de senhas vazadas. A política de senha exige apenas o tamanho.
- **Limite de tentativas** só por IP e só no login e no cadastro. Não há bloqueio por conta nem limite geral de requisições.
- **Cadastro:** responder "e-mail já cadastrado" permite descobrir quais e-mails existem. É uma decisão registrada: sem envio de e-mail, a alternativa deixaria quem já tem conta sem explicação.
- **Auditoria:** só as mudanças de status, o arquivamento e a restauração têm histórico consultável. As demais ações aparecem apenas no log de acesso.
- **Validação de CWE e CVE:** só o formato é conferido, enquanto a categoria OWASP é conferida contra o catálogo. A lista de CWE é uma seleção das mais comuns.
- **Nomes em português:** a edição 2025 do OWASP ainda não tem tradução oficial, então os nomes em português dessas categorias são traduções do projeto. Os nomes oficiais, em inglês, também ficam no catálogo.
- **Evidências:** sem antivírus e sem criptografia própria. O tipo é conferido pelo conteúdo, mas o conteúdo de PDFs e textos não é inspecionado: um SVG ou HTML renomeado para `.txt` é aceito como texto puro. Por isso o download é sempre como anexo, com `nosniff`, e o arquivo nunca é aberto pelo navegador.
- **Responsável:** qualquer membro do projeto pode ser o responsável, inclusive um visualizador, que não consegue mudar o status. Cabe à equipe escolher alguém com papel de escrita.
- **Indicadores do dashboard:** no modo "Todos os projetos", os indicadores não abrem uma lista, porque não há lista global de achados; com um projeto escolhido, abrem a lista filtrada.
- **Resumo automático:** é um template com os números encaixados, e não uma análise do conteúdo dos achados.
- **Ferramenta de gestão, não de varredura:** o VulnCase organiza os achados, mas não encontra vulnerabilidades sozinho.
- **Esteira:** não há teste dinâmico de segurança (DAST), e as GitHub Actions e as imagens Docker são fixadas por versão, não por hash.

## Evolução possível

- Confirmação de e-mail no cadastro, recuperação de senha e segundo fator.
- Trilha de auditoria para todas as ações sensíveis, com os logs enviados a um serviço central.
- Análise das evidências com antivírus e cifragem dos arquivos.
- Importação de achados de ferramentas de varredura, que o enunciado não exige.
- Notificações de prazo vencido e de achados parados.
- Fixar Actions e imagens por hash e acrescentar um teste dinâmico (DAST) à esteira.