import { keepPreviousData, useQuery } from "@tanstack/react-query"

import { queryKeys } from "@/lib/query-keys"

import { listUsers, type ListUsersParams } from "./api"

export function useUsers(params: ListUsersParams) {
  return useQuery({
    queryKey: queryKeys.userList(params),
    queryFn: ({ signal }) => listUsers(params, signal),
    placeholderData: keepPreviousData,
  })
}
