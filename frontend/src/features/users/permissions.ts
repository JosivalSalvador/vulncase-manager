import type { User } from "@/features/auth/types"

import type { ManagedUser } from "./types"

// Espelham o back. Aqui só decidem o que mostrar: quem decide é o servidor.

// A área de usuários inteira é só do ADMIN.
export function canManageUsers(user: User): boolean {
  return user.role === "ADMIN"
}

// Ninguém muda o próprio papel, nem o ADMIN: assim o sistema nunca fica sem
// ADMIN por descuido.
export function canChangeRole(user: User, target: ManagedUser): boolean {
  return canManageUsers(user) && target.id !== user.id
}
