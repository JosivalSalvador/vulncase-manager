import { Link } from "react-router"

import {
  findingsHref,
  PENDING_STATUSES,
  type FindingLinkFilters,
} from "@/features/findings/filters"

import { EmptyNote, Panel } from "./panel"
import { ProjectMonogram } from "./project-identity"
import type { ProjectSummary } from "./types"

// Quantos projetos aparecem por linha antes do "e mais N".
const PROJECT_LIMIT = 3

type Condition = {
  key: string
  label: string
  countOf: (project: ProjectSummary) => number
  filters: FindingLinkFilters
}

function conditionsOf(staleDays: number): Condition[] {
  return [
    {
      key: "critical",
      label: "Críticos pendentes",
      countOf: (project) => project.openCritical,
      filters: { severity: "CRITICAL", status: PENDING_STATUSES },
    },
    {
      key: "overdue",
      label: "Prazos vencidos",
      countOf: (project) => project.overdue,
      filters: { overdue: true },
    },
    {
      key: "stale",
      label: `Parados há mais de ${staleDays} dias`,
      countOf: (project) => project.stale,
      filters: { staleDays },
    },
    {
      key: "verification",
      label: "Aguardando verificação",
      countOf: (project) => project.awaitingVerification,
      filters: { status: ["FIXED"] },
    },
  ]
}

// "Onde agir primeiro" com todos os projetos: para cada condição, quais
// projetos a têm, com atalho para a lista já filtrada daquele projeto. Não
// repete os totais dos indicadores: mostra onde eles estão.
export function AttentionPanel({
  projects,
  staleDays,
  className,
}: {
  projects: ProjectSummary[]
  staleDays: number
  className?: string
}) {
  const rows = conditionsOf(staleDays)
    .map((condition) => ({
      condition,
      affected: projects
        .map((project) => ({ project, count: condition.countOf(project) }))
        .filter((item) => item.count > 0)
        .sort(
          (a, b) =>
            b.count - a.count ||
            a.project.name.localeCompare(b.project.name, "pt-BR"),
        ),
    }))
    .filter((row) => row.affected.length > 0)

  return (
    <Panel title="Atenção prioritária" className={className}>
      {rows.length === 0 ? (
        <EmptyNote>
          Nada pede ação imediata: nenhum crítico pendente, vencido, parado ou
          aguardando verificação.
        </EmptyNote>
      ) : (
        <ul aria-label="Atenção prioritária" className="divide-y">
          {rows.map(({ condition, affected }) => {
            const extra = affected.length - PROJECT_LIMIT

            return (
              <li
                key={condition.key}
                className="grid gap-x-4 gap-y-1.5 py-2 first:pt-0 last:pb-0 sm:grid-cols-[13rem_1fr] sm:items-center"
              >
                <p className="text-sm font-medium">{condition.label}</p>
                <ul className="flex flex-wrap gap-1.5">
                  {affected
                    .slice(0, PROJECT_LIMIT)
                    .map(({ project, count }) => (
                      <li key={project.id}>
                        <Link
                          to={findingsHref(project.id, condition.filters)}
                          aria-label={`${project.name}: ${count} ${condition.label.toLowerCase()}`}
                          className="inline-flex items-center gap-2 rounded-md border bg-background py-0.5 pr-2 pl-0.5 text-sm transition-colors outline-none hover:bg-muted focus-visible:ring-3 focus-visible:ring-ring/50"
                        >
                          <ProjectMonogram
                            id={project.id}
                            name={project.name}
                            size="xs"
                          />
                          <span className="max-w-40 truncate">
                            {project.name}
                          </span>
                          <span className="font-semibold tabular-nums">
                            {count}
                          </span>
                        </Link>
                      </li>
                    ))}
                  {extra > 0 && (
                    <li className="self-center text-sm text-muted-foreground">
                      e mais {extra}
                    </li>
                  )}
                </ul>
              </li>
            )
          })}
        </ul>
      )}
    </Panel>
  )
}
