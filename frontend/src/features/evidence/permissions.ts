import type { User } from "@/features/auth/types"
import { canWriteFindings } from "@/features/findings/permissions"
import type { Project } from "@/features/projects/types"

import type { Evidence } from "./types"

// Espelham o back. Aqui só decidem o que mostrar: quem decide é o servidor.

// Enviar evidência é escrever no achado: ADMIN e ANALYST.
export function canUploadEvidence(user: User): boolean {
  return canWriteFindings(user)
}

// Excluir: quem enviou, o dono do projeto ou um ADMIN. A rota também exige
// ADMIN ou ANALYST, então um VIEWER nunca exclui, nem sendo o dono.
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
