import type { Role } from "@/features/auth/types"
import { api } from "@/lib/api"
import type { Paginated } from "@/lib/pagination"

import type { ManagedUser } from "./types"

export type ListUsersParams = {
  page?: number
  pageSize?: number
  // Busca no nome ou no e-mail.
  search?: string
  role?: Role
}

// Só ADMIN. Filtros vazios são omitidos da URL pelo cliente da API.
export function listUsers(params: ListUsersParams, signal?: AbortSignal) {
  return api<Paginated<ManagedUser>>("/users", { query: params, signal })
}

// O back recusa mudar o próprio papel (409).
export function updateUserRole(userId: string, role: Role) {
  return api<ManagedUser>(`/users/${userId}/role`, {
    method: "PATCH",
    body: { role },
  })
}
