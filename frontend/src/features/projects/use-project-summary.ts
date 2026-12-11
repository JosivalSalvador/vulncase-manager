import { useQuery } from "@tanstack/react-query"

import { queryKeys } from "@/lib/query-keys"

import { fetchSummary } from "./api"

export function useProjectSummary(projectId: string, enabled = true) {
  return useQuery({
    enabled: enabled && projectId !== "",
    queryKey: queryKeys.projectSummary(projectId),
    queryFn: ({ signal }) => fetchSummary(projectId, signal),
  })
}
