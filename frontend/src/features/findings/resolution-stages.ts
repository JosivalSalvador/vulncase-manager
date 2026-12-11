import { CLOSED_STATUSES } from "./filters"
import type { FindingStatus } from "./labels"

// Etapas da remediação, na ordem do trabalho. Seguem as transições do back
// (findings.transitions.ts): OPEN -> IN_PROGRESS -> FIXED -> VERIFIED; risco
// aceito e falso positivo também encerram o achado, mas sem correção.
//
// Fica fora dos componentes de propósito: o fluxo do painel usa estas etapas
// hoje, e um quadro Kanban de remediação pode usar as mesmas como colunas
// (id estável, status de cada coluna e se a coluna conta como pendente).
export type ResolutionStageId =
  "open" | "in_progress" | "awaiting_verification" | "closed"

export type ResolutionStage = {
  id: ResolutionStageId
  label: string
  statuses: readonly FindingStatus[]
  // Conta em "Pendentes de correção" (OPEN_STATUSES do back).
  pending: boolean
  // Classe do marcador da etapa (mesmos tokens dos selos de status).
  dot: string
}

export const RESOLUTION_STAGES: readonly ResolutionStage[] = [
  {
    id: "open",
    label: "Aberto",
    statuses: ["OPEN"],
    pending: true,
    dot: "bg-status-open",
  },
  {
    id: "in_progress",
    label: "Em correção",
    statuses: ["IN_PROGRESS"],
    pending: true,
    dot: "bg-status-in-progress",
  },
  {
    id: "awaiting_verification",
    label: "Aguardando verificação",
    statuses: ["FIXED"],
    pending: false,
    dot: "bg-status-fixed",
  },
  {
    id: "closed",
    label: "Encerrado",
    statuses: CLOSED_STATUSES,
    pending: false,
    dot: "bg-muted-foreground",
  },
]

// As etapas pendentes juntas são exatamente o indicador "Pendentes de
// correção". Conferido no teste, para o fluxo e o indicador não divergirem.
export const PENDING_STAGE_STATUSES: readonly FindingStatus[] =
  RESOLUTION_STAGES.filter((stage) => stage.pending).flatMap(
    (stage) => stage.statuses,
  )

export function stageCount(
  byStatus: Record<FindingStatus, number>,
  stage: Pick<ResolutionStage, "statuses">,
): number {
  return stage.statuses.reduce((sum, status) => sum + byStatus[status], 0)
}
