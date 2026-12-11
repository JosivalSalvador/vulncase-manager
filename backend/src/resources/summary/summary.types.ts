import type { z } from "zod"

import type { FindingStatus } from "../findings/findings.types.js"
import type {
  ReportFinding,
  ReportSummary,
  Severity,
} from "../reports/reports.types.js"
import type { summaryQuerySchema } from "./summary.schema.js"

export type SummaryQuery = z.infer<typeof summaryQuerySchema>

export interface SummaryTextInput {
  projectName: string
  staleDays: number
  findings: ReportFinding[]
}

// Um achado da lista "tratar primeiro", com todas as condições dele.
export interface SummaryPriority {
  id: string
  title: string
  severity: Severity
  status: FindingStatus
  overdue: boolean
  stale: boolean
  // Só o dia (AAAA-MM-DD), ou null sem prazo.
  dueDate: string | null
  assigneeName: string | null
}

export type SummaryHighlightKind =
  | "SEVERE_CONCENTRATION"
  | "OVERDUE_AND_STALE"
  | "UNASSIGNED"
  | "AWAITING_VERIFICATION"

// Um ponto de atenção pronto para exibir, com a contagem separada do texto.
export interface SummaryHighlight {
  kind: SummaryHighlightKind
  count: number
  text: string
}

export interface ProjectSummary {
  // Dia do calendário no fuso configurado (AAAA-MM-DD).
  generatedOn: string
  staleDays: number
  // Texto pronto, em parágrafos separados por uma linha em branco.
  text: string
  // Os mesmos números do relatório, para exibir em cartões ou gráficos.
  numbers: ReportSummary
  // A mesma priorização do texto, em formato de lista (até 5 achados).
  priorities: SummaryPriority[]
  // Pontos de atenção que não são só repetir os números.
  highlights: SummaryHighlight[]
}
