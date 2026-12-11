import { useQuery } from "@tanstack/react-query"

import { api } from "@/lib/api"
import { queryKeys } from "@/lib/query-keys"

import type { ProjectStats } from "./types"

// enabled: o dashboard só busca quando um projeto está escolhido.
export function useProjectStats(projectId: string, enabled = true) {
  return useQuery({
    enabled: enabled && projectId !== "",
    queryKey: queryKeys.projectStats(projectId),
    queryFn: ({ signal }) =>
      api<ProjectStats>(`/projects/${projectId}/stats`, { signal }),
  })
}
