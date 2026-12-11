import type { FindingStatus } from "./labels"

// Espelha o allowedTransitions do back (findings.transitions.ts). Aqui só serve
// para oferecer na tela as mudanças que valem: quem decide é o servidor.
const ALLOWED_TRANSITIONS: Record<FindingStatus, FindingStatus[]> = {
  OPEN: ["IN_PROGRESS", "ACCEPTED_RISK", "FALSE_POSITIVE"],
  IN_PROGRESS: ["OPEN", "FIXED", "ACCEPTED_RISK", "FALSE_POSITIVE"],
  FIXED: ["VERIFIED", "IN_PROGRESS", "OPEN"],
  VERIFIED: ["OPEN"],
  ACCEPTED_RISK: ["OPEN"],
  FALSE_POSITIVE: ["OPEN"],
}

export function nextStatuses(status: FindingStatus): FindingStatus[] {
  return ALLOWED_TRANSITIONS[status]
}

const CLOSED: FindingStatus[] = [
  "FIXED",
  "VERIFIED",
  "ACCEPTED_RISK",
  "FALSE_POSITIVE",
]

// Espelha o noteRequired do back: fechar sem corrigir (risco aceito ou falso
// positivo) ou desfazer um fechamento pede justificativa.
export function noteRequired(from: FindingStatus, to: FindingStatus): boolean {
  if (to === "ACCEPTED_RISK" || to === "FALSE_POSITIVE") return true
  return CLOSED.includes(from) && (to === "OPEN" || to === "IN_PROGRESS")
}
