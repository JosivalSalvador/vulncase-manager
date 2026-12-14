import { useMutation, useQueryClient } from "@tanstack/react-query"

import { queryKeys } from "@/lib/query-keys"

import { deleteEvidence, uploadEvidence } from "./api"

// Evidência não entra nos números do projeto nem no dashboard: enviar ou
// excluir muda só a lista do próprio achado.
//
// A lista é buscada de novo também quando dá erro: um 409 no envio (limite de
// 10) ou um 404 na exclusão quer dizer que outra pessoa mexeu nela antes.
function useRefreshEvidence(projectId: string, findingId: string) {
  const queryClient = useQueryClient()

  return () =>
    queryClient.invalidateQueries({
      queryKey: queryKeys.findingEvidence(projectId, findingId),
    })
}

export function useUploadEvidence(projectId: string, findingId: string) {
  const refresh = useRefreshEvidence(projectId, findingId)

  return useMutation({
    mutationFn: (file: File) => uploadEvidence(projectId, findingId, file),
    onSettled: () => refresh(),
  })
}

export function useDeleteEvidence(projectId: string, findingId: string) {
  const refresh = useRefreshEvidence(projectId, findingId)

  return useMutation({
    mutationFn: (evidenceId: string) =>
      deleteEvidence(projectId, findingId, evidenceId),
    onSettled: () => refresh(),
  })
}
