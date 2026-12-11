import type { ProjectSummary } from "./types"

// Ordem por necessidade de atenção, com critério à vista (sem índice
// inventado): críticos pendentes, depois vencidos, parados, pendentes e, no
// empate, o nome.
export function sortByAttention(projects: ProjectSummary[]): ProjectSummary[] {
  return [...projects].sort(
    (a, b) =>
      b.openCritical - a.openCritical ||
      b.overdue - a.overdue ||
      b.stale - a.stale ||
      b.open - a.open ||
      a.name.localeCompare(b.name, "pt-BR"),
  )
}
