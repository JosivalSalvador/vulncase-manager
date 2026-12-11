import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import { queryKeys } from "@/lib/query-keys"

import { deleteEvidence, listEvidence, uploadEvidence } from "./api"

export function useEvidence(projectId: string, findingId: string) {
  return useQuery({
    queryKey: queryKeys.findingEvidence(projectId, findingId),
    queryFn: ({ signal }) => listEvidence(projectId, findingId, signal),
  })
}

export function useUploadEvidence(projectId: string, findingId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (file: File) => uploadEvidence(projectId, findingId, file),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.findingEvidence(projectId, findingId),
      }),
  })
}

export function useDeleteEvidence(projectId: string, findingId: string) {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: (evidenceId: string) =>
      deleteEvidence(projectId, findingId, evidenceId),
    onSuccess: () =>
      queryClient.invalidateQueries({
        queryKey: queryKeys.findingEvidence(projectId, findingId),
      }),
  })
}
