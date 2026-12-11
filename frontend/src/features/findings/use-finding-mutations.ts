import {
  useMutation,
  useQueryClient,
  type QueryClient,
} from "@tanstack/react-query"

import { ApiError } from "@/lib/api-error"
import { queryKeys } from "@/lib/query-keys"

import {
  archiveFinding,
  changeFindingStatus,
  createFinding,
  deleteFinding,
  restoreFinding,
  updateFinding,
} from "./api"
import type { FindingStatus } from "./labels"
import type { FindingBody } from "./types"

// Criar, editar, mudar o status, arquivar, restaurar e excluir mudam as listas de achados, os
// números do projeto (painel e resumo) e o dashboard geral.
function refreshFindings(
  queryClient: QueryClient,
  projectId: string,
  deletedId?: string,
) {
  return Promise.all([
    queryClient.invalidateQueries({
      queryKey: queryKeys.projectFindings(projectId),
      // Achado excluído: o detalhe e o histórico dele não são buscados de novo,
      // porque dariam 404 com a página ainda aberta. O id é o 5º item da chave.
      predicate: (query) =>
        deletedId === undefined || query.queryKey[4] !== deletedId,
    }),
    queryClient.invalidateQueries({
      queryKey: queryKeys.projectNumbers(projectId),
    }),
    queryClient.invalidateQueries({ queryKey: queryKeys.overallStats }),
  ])
}

export function useCreateFinding(projectId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (body: FindingBody) => createFinding(projectId, body),
    onSuccess: () => refreshFindings(queryClient, projectId),
  })
}

export function useUpdateFinding(projectId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, body }: { id: string; body: FindingBody }) =>
      updateFinding(projectId, id, body),
    onSuccess: () => refreshFindings(queryClient, projectId),
  })
}

export function useDeleteFinding(projectId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (id: string) => deleteFinding(projectId, id),
    onSuccess: (_data, id) => refreshFindings(queryClient, projectId, id),
  })
}

export function useArchiveFinding(projectId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, reason }: { id: string; reason: string }) =>
      archiveFinding(projectId, id, reason),
    onSuccess: () => refreshFindings(queryClient, projectId),
  })
}

export function useRestoreFinding(projectId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, note }: { id: string; note?: string }) =>
      restoreFinding(projectId, id, note),
    onSuccess: () => refreshFindings(queryClient, projectId),
  })
}

export function useChangeFindingStatus(projectId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({
      id,
      status,
      note,
    }: {
      id: string
      status: FindingStatus
      note?: string
    }) => changeFindingStatus(projectId, id, status, note),
    onSuccess: () => refreshFindings(queryClient, projectId),
    // 409: a transição não vale mais (alguém mudou o status antes). Busca o
    // achado de novo para a tela mostrar o status de agora.
    onError: (error) =>
      error instanceof ApiError && error.status === 409
        ? queryClient.invalidateQueries({
            queryKey: queryKeys.projectFindings(projectId),
          })
        : undefined,
  })
}
