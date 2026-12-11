import type { Role } from "@/features/auth/types"

// Usuário como o back devolve em GET /users (sem a senha, nunca).
export type ManagedUser = {
  id: string
  fullname: string
  email: string
  role: Role
  createdAt: string
}
