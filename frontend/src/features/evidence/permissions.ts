import type { User } from "@/features/auth/types"
import { canWriteFindings } from "@/features/findings/permissions"
import type { Project } from "@/features/projects/types"

import type { Evidence } from "./types"

// Espelham o back. Aqui só decidem o que mostrar: quem decide é o servidor.
export function canUploadEvidence(user: User): boolean {
  return canWriteFindings(user)
}

// Excluir: quem enviou, o dono do projeto ou um ADMIN.
export function canDeleteEvidence(
  user: User,
  project: Project,
  evidence: Evidence,
): boolean {
  return (
    canWriteFindings(user) &&
    (user.role === "ADMIN" ||
      project.ownerId === user.id ||
      evidence.uploadedBy.id === user.id)
  )
}
