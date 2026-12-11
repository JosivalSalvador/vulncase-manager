import type { FindingStatus, Severity } from "@/features/findings/labels"

// Resposta do back para um projeto.
export type Project = {
  id: string
  name: string
  description: string | null
  ownerId: string
  createdAt: string
  updatedAt: string
}

// Corpo do POST e do PATCH.
export type ProjectBody = { name: string; description: string | null }

// Um achado da lista "tratar primeiro", na ordem do resumo automático:
// severidade, depois vencido, depois parado, depois o mais antigo.
export type SummaryPriority = {
  id: string
  title: string
  severity: Severity
  status: FindingStatus
  overdue: boolean
  stale: boolean
  // Só o dia (AAAA-MM-DD).
  dueDate: string | null
  assigneeName: string | null
}

export type SummaryHighlightKind =
  | "SEVERE_CONCENTRATION"
  | "OVERDUE_AND_STALE"
  | "UNASSIGNED"
  | "AWAITING_VERIFICATION"

export type SummaryHighlight = {
  kind: SummaryHighlightKind
  count: number
  text: string
}

// Resposta do GET /projects/:id/summary. O back manda também "numbers", que o
// painel já tem pelo /stats.
export type AutoSummary = {
  // Dia no formato AAAA-MM-DD.
  generatedOn: string
  staleDays: number
  // Parágrafos separados por uma linha em branco.
  text: string
  priorities: SummaryPriority[]
  highlights: SummaryHighlight[]
}
