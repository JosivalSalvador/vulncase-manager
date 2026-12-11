import { useMutation, useQuery, useQueryClient } from "@tanstack/react-query"

import type { Role } from "@/features/auth/types"
import { queryKeys } from "@/lib/query-keys"

import { listUsers, updateUserRole, type ListUsersParams } from "./api"

export function useUsers(params: ListUsersParams) {
  return useQuery({
    queryKey: queryKeys.userList(params),
    queryFn: ({ signal }) => listUsers(params, signal),
    // Mantém a lista anterior enquanto a próxima página ou filtro carrega.
    placeholderData: (previous) => previous,
  })
}

export function useUpdateUserRole() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, role }: { id: string; role: Role }) =>
      updateUserRole(id, role),
    // O papel muda o que a pessoa vê em todo lugar (membros, filtro por papel).
    onSuccess: () =>
      Promise.all([
        queryClient.invalidateQueries({ queryKey: queryKeys.users }),
        queryClient.invalidateQueries({ queryKey: queryKeys.projects }),
      ]),
  })
}
