import { describe, expect, it } from "vitest"

import type { User } from "@/features/auth/types"

import { canChangeRole, canManageUsers } from "./permissions"
import type { ManagedUser } from "./types"

function user(role: User["role"], id: string): User {
  return { id, email: "a@a.com", fullname: "Fulano", role }
}

function target(id: string): ManagedUser {
  return {
    id,
    fullname: "Bruno Tavares",
    email: "bruno@vulncase.test",
    role: "ANALYST",
    createdAt: "2026-11-20T12:00:00.000Z",
  }
}

describe("canManageUsers", () => {
  it("só o ADMIN entra na área de usuários", () => {
    expect(canManageUsers(user("ADMIN", "9"))).toBe(true)
    expect(canManageUsers(user("ANALYST", "2"))).toBe(false)
    expect(canManageUsers(user("VIEWER", "3"))).toBe(false)
  })
})

describe("canChangeRole", () => {
  it("o ADMIN muda o papel dos outros", () => {
    expect(canChangeRole(user("ADMIN", "9"), target("2"))).toBe(true)
  })

  it("ninguém muda o próprio papel, nem o ADMIN", () => {
    expect(canChangeRole(user("ADMIN", "9"), target("9"))).toBe(false)
  })

  it("quem não é ADMIN não muda papel de ninguém", () => {
    expect(canChangeRole(user("ANALYST", "2"), target("3"))).toBe(false)
  })
})
