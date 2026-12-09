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
