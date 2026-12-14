import { useQuery } from "@tanstack/react-query"

import { queryKeys } from "@/lib/query-keys"

import { listEvidence } from "./api"

export function useEvidence(projectId: string, findingId: string) {
  return useQuery({
    queryKey: queryKeys.findingEvidence(projectId, findingId),
    queryFn: ({ signal }) => listEvidence(projectId, findingId, signal),
    select: (response) => response.data,
  })
}
