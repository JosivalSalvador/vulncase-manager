// Chaves do cache do TanStack Query, num lugar só para não divergirem.
export const queryKeys = {
  currentUser: ["auth", "me"] as const,
  overallStats: ["stats", "overall"] as const,
  // Prefixo de tudo sobre projetos: invalidar ele atinge listas e detalhes.
  projects: ["projects"] as const,
  projectList: (params: object) => ["projects", "list", params] as const,
  projectDetail: (id: string) => ["projects", "detail", id] as const,
  // Números que saem dos achados (painel, resumo): quem mexer em achado deve
  // invalidar o prefixo projectNumbers.
  projectNumbers: (id: string) => ["projects", "numbers", id] as const,
  projectStats: (id: string) => ["projects", "numbers", id, "stats"] as const,
  projectSummary: (id: string) =>
    ["projects", "numbers", id, "summary"] as const,
  // Ativos de um projeto: o prefixo pega todas as listas dele. Fica debaixo de
  // ["projects"], então apagar o projeto também limpa os ativos do cache.
  projectAssets: (id: string) => ["projects", "assets", id] as const,
  assetList: (id: string, params: object) =>
    ["projects", "assets", id, "list", params] as const,
  // Membros de todos os projetos: a lista mostra o papel de cada um, então
  // mudar o papel de um usuário atualiza todas.
  allMembers: ["projects", "members"] as const,
  // Membros de um projeto: mesma ideia dos ativos (prefixo pega as listas).
  projectMembers: (id: string) => ["projects", "members", id] as const,
  memberList: (id: string, params: object) =>
    ["projects", "members", id, "list", params] as const,
  // Achados de um projeto: mesma ideia dos ativos (prefixo pega as listas).
  projectFindings: (id: string) => ["projects", "findings", id] as const,
  findingList: (id: string, params: object) =>
    ["projects", "findings", id, "list", params] as const,
  // Detalhe e histórico ficam debaixo do mesmo prefixo: criar, editar, mudar o
  // status ou excluir já atualizam os dois.
  findingDetail: (id: string, findingId: string) =>
    ["projects", "findings", id, "detail", findingId] as const,
  findingHistory: (id: string, findingId: string, params: object) =>
    ["projects", "findings", id, "history", findingId, params] as const,
  // Evidências também: com o id do achado no 5º item, excluir o achado não
  // busca de novo as evidências dele (dariam 404 com a página ainda aberta).
  findingEvidence: (id: string, findingId: string) =>
    ["projects", "findings", id, "evidence", findingId] as const,
  // Fica fora do prefixo dos achados: salvar não pode refazer esta consulta com
  // o formulário aberto, senão o achado novo apareceria como duplicata dele.
  findingDuplicates: (id: string, params: object | null) =>
    ["projects", "duplicates", id, params] as const,
  // Área de admin: o prefixo pega todas as listas de usuários.
  users: ["users"] as const,
  userList: (params: object) => ["users", "list", params] as const,
  owaspCatalog: ["catalog", "owasp"] as const,
  cweCatalog: ["catalog", "cwe"] as const,
}
