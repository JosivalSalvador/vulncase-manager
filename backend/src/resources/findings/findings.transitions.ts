import { AppError } from "../../utils/AppError.js"
import type { FindingStatus } from "./findings.types.js"

export const allowedTransitions: Record<FindingStatus, FindingStatus[]> = {
  OPEN: ["IN_PROGRESS", "ACCEPTED_RISK", "FALSE_POSITIVE"],
  IN_PROGRESS: ["OPEN", "FIXED", "ACCEPTED_RISK", "FALSE_POSITIVE"],
  FIXED: ["VERIFIED", "IN_PROGRESS", "OPEN"],
  VERIFIED: ["OPEN"],
  ACCEPTED_RISK: ["OPEN"],
  FALSE_POSITIVE: ["OPEN"],
}

// Achados que ainda exigem trabalho. É a base das contagens de "abertos",
// "vencidos" e "parados": FIXED já foi corrigido e aguarda só a verificação.
export const OPEN_STATUSES: FindingStatus[] = ["OPEN", "IN_PROGRESS"]

// Status em que o achado sai da fila de trabalho.
const CLOSED_STATUSES: FindingStatus[] = [
  "FIXED",
  "VERIFIED",
  "ACCEPTED_RISK",
  "FALSE_POSITIVE",
]

// Mudanças que pedem justificativa (o campo "note" do histórico): fechar o
// achado sem corrigir (risco aceito ou falso positivo) e desfazer um
// fechamento (voltar para OPEN ou IN_PROGRESS). São as decisões que alguém vai
// querer entender depois.
export function noteRequired(from: FindingStatus, to: FindingStatus): boolean {
  if (to === "ACCEPTED_RISK" || to === "FALSE_POSITIVE") return true
  return CLOSED_STATUSES.includes(from) && OPEN_STATUSES.includes(to)
}

export function assertNoteGiven(
  from: FindingStatus,
  to: FindingStatus,
  note: string | undefined,
): void {
  if (noteRequired(from, to) && note === undefined) {
    throw new AppError(
      400,
      `Informe uma justificativa (note) para mudar de ${from} para ${to}`,
    )
  }
}

export function assertTransitionAllowed(
  from: FindingStatus,
  to: FindingStatus,
): void {
  if (from === to) {
    throw new AppError(409, `O achado já está com o status ${to}`)
  }

  const allowed = allowedTransitions[from]
  if (!allowed.includes(to)) {
    throw new AppError(
      409,
      `Não é possível mudar de ${from} para ${to}. Permitidos: ${allowed.join(", ")}`,
    )
  }
}
