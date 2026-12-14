import type { Role } from "@/features/auth/types"

// Um usuário como a área de admin vê: o back nunca manda o hash da senha.
export type ManagedUser = {
  id: string
  fullname: string
  email: string
  role: Role
  // Quando a conta foi criada.
  createdAt: string
}
