import { useQuery } from "@tanstack/react-query"

import { queryKeys } from "@/lib/query-keys"

import { fetchFinding } from "./api"

export function useFinding(projectId: string, findingId: string) {
  return useQuery({
    queryKey: queryKeys.findingDetail(projectId, findingId),
    queryFn: ({ signal }) => fetchFinding(projectId, findingId, signal),
  })
}
