import { useMutation, useQueryClient } from "@tanstack/react-query"

import type { Role } from "@/features/auth/types"
import { queryKeys } from "@/lib/query-keys"

import { updateUserRole } from "./api"

export function useUpdateUserRole() {
  const queryClient = useQueryClient()

  return useMutation({
    mutationFn: ({ id, role }: { id: string; role: Role }) =>
      updateUserRole(id, role),
    // A lista de membros de cada projeto mostra o papel da pessoa.
    onSuccess: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.allMembers }),
    // As listas de usuários são buscadas de novo também no erro: um 404 quer
    // dizer que o usuário não existe mais, e a tela está velha.
    onSettled: () =>
      queryClient.invalidateQueries({ queryKey: queryKeys.users }),
  })
}
