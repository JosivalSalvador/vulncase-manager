import type { FindingStatus, Severity } from "@/features/findings/labels"

// Resposta do GET /stats.
export type ProjectSummary = {
  id: string
  name: string
  total: number
  open: number
  openCritical: number
  overdue: number
  // Pendentes registrados há mais de staleDays dias.
  stale: number
  // Corrigidos (FIXED) que ainda esperam verificação.
  awaitingVerification: number
}

export type OverallStats = {
  totals: {
    total: number
    open: number
    openCritical: number
    overdue: number
    stale: number
    staleDays: number
    bySeverity: Record<Severity, number>
    // Só os pendentes (OPEN e IN_PROGRESS).
    openBySeverity: Record<Severity, number>
    byStatus: Record<FindingStatus, number>
  }
  projects: ProjectSummary[]
}

// Resposta do GET /projects/:projectId/stats.
export type ProjectStats = {
  total: number
  open: number
  overdue: number
  stale: number
  staleDays: number
  bySeverity: Record<Severity, number>
  openBySeverity: Record<Severity, number>
  byStatus: Record<FindingStatus, number>
  // Já vem ordenada, da categoria com mais achados para a com menos.
  byOwasp: { category: string; count: number }[]
  // O mesmo, só com os pendentes.
  openByOwasp: { category: string; count: number }[]
}
