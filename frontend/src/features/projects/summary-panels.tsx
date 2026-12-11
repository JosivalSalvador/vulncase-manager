import {
  ChevronRight,
  Clock,
  ShieldCheck,
  TriangleAlert,
  UserX,
  type LucideIcon,
} from "lucide-react"
import { Link } from "react-router"

import { SeverityBadge, StatusBadge } from "@/features/findings/badges"
import { formatDueDate } from "@/features/findings/due-date"
import { OverdueFlag, StaleFlag } from "@/features/findings/finding-flags"
import { findingsHref, PENDING_STATUSES } from "@/features/findings/filters"
import {
  EmptyNote,
  Panel,
  PanelError,
  PanelLoading,
} from "@/features/stats/panel"

import type { SummaryHighlightKind } from "./types"
import { useProjectSummary } from "./use-project-summary"

// "2026-11-26" -> "26/11/2026", sem passar por Date (evita deslocar o dia).
function formatDay(day: string): string {
  const [year, month, date] = day.split("-")

  return `${date}/${month}/${year}`
}

const LINK =
  "rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"

type PriorityFindingsProps = {
  projectId: string
  className?: string
  title?: string
}

// Achados que pedem ação primeiro, com todas as condições de cada um. A ordem
// é a do resumo automático do back (pickPriorities), não uma regra nova.
export function PriorityFindings({
  projectId,
  className,
  title = "Achados prioritários",
}: PriorityFindingsProps) {
  const { data, isPending, error, refetch } = useProjectSummary(projectId)

  return (
    <Panel
      title={title}
      action={
        <Link
          to={findingsHref(projectId, { status: PENDING_STATUSES })}
          className={`inline-flex items-center gap-1 text-sm font-medium ${LINK}`}
        >
          Ver todos os pendentes
          <ChevronRight aria-hidden="true" className="size-4" />
        </Link>
      }
      className={className}
    >
      {isPending && <PanelLoading rows={4} />}
      {error && (
        <PanelError message={error.message} onRetry={() => void refetch()} />
      )}
      {data &&
        (data.priorities.length === 0 ? (
          <EmptyNote>
            Nenhum achado pendente: não há o que tratar primeiro agora.
          </EmptyNote>
        ) : (
          <ol aria-label={title} className="divide-y">
            {data.priorities.map((item, index) => (
              <li
                key={item.id}
                className="flex items-start gap-3 py-3 first:pt-0 last:pb-0"
              >
                <span
                  aria-hidden="true"
                  className="mt-0.5 inline-flex size-6 shrink-0 items-center justify-center rounded-md bg-muted text-xs font-semibold tabular-nums"
                >
                  {index + 1}
                </span>
                <div className="min-w-0 flex-1 space-y-1.5">
                  <Link
                    to={`/projects/${projectId}/findings/${item.id}`}
                    className={`block text-sm font-medium ${LINK}`}
                  >
                    {item.title}
                  </Link>
                  <div className="flex flex-wrap items-center gap-1.5">
                    <SeverityBadge severity={item.severity} />
                    <StatusBadge status={item.status} />
                    {item.overdue && (
                      <OverdueFlag
                        dueDate={
                          item.dueDate ? formatDueDate(item.dueDate) : null
                        }
                      />
                    )}
                    {item.stale && <StaleFlag staleDays={data.staleDays} />}
                    <span className="text-sm text-muted-foreground">
                      {item.assigneeName
                        ? `Responsável: ${item.assigneeName}`
                        : "Sem responsável"}
                    </span>
                  </div>
                </div>
              </li>
            ))}
          </ol>
        ))}
    </Panel>
  )
}

// Para onde cada destaque leva, quando existe uma lista filtrada que o mostra.
function highlightHref(
  projectId: string,
  kind: SummaryHighlightKind,
  staleDays: number,
): string | undefined {
  switch (kind) {
    case "OVERDUE_AND_STALE":
      return findingsHref(projectId, { overdue: true, staleDays })
    case "AWAITING_VERIFICATION":
      return findingsHref(projectId, { status: ["FIXED"] })
    default:
      return undefined
  }
}

// Ícone de cada tipo de destaque: discreto, só para facilitar a leitura. O
// tom segue o dos indicadores (crítico, atenção) ou o selo de status.
const HIGHLIGHT_ICON: Record<
  SummaryHighlightKind,
  { icon: LucideIcon; tone: string }
> = {
  SEVERE_CONCENTRATION: { icon: TriangleAlert, tone: "text-tone-danger" },
  OVERDUE_AND_STALE: { icon: Clock, tone: "text-tone-warning" },
  UNASSIGNED: { icon: UserX, tone: "text-muted-foreground" },
  AWAITING_VERIFICATION: { icon: ShieldCheck, tone: "text-status-fixed" },
}

// Pontos de atenção do resumo automático: só o que os indicadores não mostram
// sozinhos. O texto completo continua disponível, recolhido, para copiar.
export function SummaryHighlights({
  projectId,
  className,
}: {
  projectId: string
  className?: string
}) {
  const { data, isPending, error, refetch } = useProjectSummary(projectId)

  return (
    <Panel
      title="Pontos de atenção"
      description={
        data ? `Gerado em ${formatDay(data.generatedOn)}` : undefined
      }
      className={className}
    >
      {isPending && <PanelLoading rows={3} />}
      {error && (
        <PanelError message={error.message} onRetry={() => void refetch()} />
      )}
      {data && (
        <>
          {data.highlights.length === 0 ? (
            <EmptyNote>Nenhum ponto de atenção além dos indicadores.</EmptyNote>
          ) : (
            <ul aria-label="Pontos de atenção" className="space-y-2 text-sm">
              {data.highlights.map((highlight) => {
                const href = highlightHref(
                  projectId,
                  highlight.kind,
                  data.staleDays,
                )

                const { icon: Icon, tone } = HIGHLIGHT_ICON[highlight.kind]

                return (
                  <li key={highlight.kind} className="flex gap-2">
                    <Icon
                      aria-hidden="true"
                      className={`mt-0.5 size-4 shrink-0 ${tone}`}
                    />
                    {href ? (
                      <Link to={href} className={LINK}>
                        {highlight.text}
                      </Link>
                    ) : (
                      <span>{highlight.text}</span>
                    )}
                  </li>
                )
              })}
            </ul>
          )}
          <details className="text-sm">
            <summary
              className={`cursor-pointer text-muted-foreground hover:text-foreground ${LINK}`}
            >
              Ver o resumo em texto
            </summary>
            <div className="mt-2 space-y-2 rounded-lg bg-muted/50 p-3">
              {data.text.split(/\n\s*\n/).map((paragraph) => (
                // Uma quebra de linha simples (lista numerada) é mantida.
                <p key={paragraph} className="whitespace-pre-line">
                  {paragraph}
                </p>
              ))}
            </div>
          </details>
        </>
      )}
    </Panel>
  )
}
