import { useQuery } from "@tanstack/react-query"

import { queryKeys } from "@/lib/query-keys"

import { listFindingHistory, type ListHistoryParams } from "./api"

export function useFindingHistory(
  projectId: string,
  findingId: string,
  params: ListHistoryParams,
) {
  return useQuery({
    queryKey: queryKeys.findingHistory(projectId, findingId, params),
    queryFn: ({ signal }) =>
      listFindingHistory(projectId, findingId, params, signal),
    // Mantém a página anterior durante a troca de página, mas só dentro do
    // mesmo achado (o id é o 5º item da chave).
    placeholderData: (previous, previousQuery) =>
      previousQuery?.queryKey[4] === findingId ? previous : undefined,
  })
}
