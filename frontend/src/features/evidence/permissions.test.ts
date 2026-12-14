import { describe, expect, it } from "vitest"

import type { User } from "@/features/auth/types"
import type { Project } from "@/features/projects/types"

import { canDeleteEvidence, canUploadEvidence } from "./permissions"
import type { Evidence } from "./types"

// Dono do projeto: usuário "1".
const project: Project = {
  id: "p1",
  name: "Portal do Aluno",
  description: null,
  ownerId: "1",
  createdAt: "2026-11-20T12:00:00.000Z",
  updatedAt: "2026-11-20T12:00:00.000Z",
}

function user(role: User["role"], id: string): User {
  return { id, email: "a@a.com", fullname: "Fulano", role }
}

function evidence(uploaderId: string): Evidence {
  return {
    id: "e1",
    originalName: "print.png",
    mimeType: "image/png",
    size: 1024,
    createdAt: "2026-11-20T12:00:00.000Z",
    uploadedBy: { id: uploaderId, fullname: "Fulano" },
  }
}

describe("canUploadEvidence", () => {
  it("ADMIN e ANALYST enviam, VIEWER não", () => {
    expect(canUploadEvidence(user("ADMIN", "9"))).toBe(true)
    expect(canUploadEvidence(user("ANALYST", "2"))).toBe(true)
    expect(canUploadEvidence(user("VIEWER", "3"))).toBe(false)
  })
})

describe("canDeleteEvidence", () => {
  it("quem enviou, o dono do projeto e o ADMIN excluem", () => {
    expect(
      canDeleteEvidence(user("ANALYST", "2"), project, evidence("2")),
    ).toBe(true)
    expect(
      canDeleteEvidence(user("ANALYST", "1"), project, evidence("2")),
    ).toBe(true)
    expect(canDeleteEvidence(user("ADMIN", "9"), project, evidence("2"))).toBe(
      true,
    )
  })

  it("outro ANALYST do projeto não exclui", () => {
    expect(
      canDeleteEvidence(user("ANALYST", "4"), project, evidence("2")),
    ).toBe(false)
  })

  it("VIEWER nunca exclui, nem sendo o dono ou quem enviou", () => {
    expect(canDeleteEvidence(user("VIEWER", "1"), project, evidence("1"))).toBe(
      false,
    )
  })
})
