import { ChevronRight } from "lucide-react"
import { Link } from "react-router"

import { STATUSES, type FindingStatus } from "@/features/findings/labels"
import {
  PENDING_STAGE_STATUSES,
  RESOLUTION_STAGES,
  stageCount,
} from "@/features/findings/resolution-stages"

import { Panel } from "./panel"

type ResolutionFlowProps = {
  byStatus: Record<FindingStatus, number>
  // Link de cada etapa para a lista filtrada (só quando há um projeto).
  hrefFor?: (statuses: readonly FindingStatus[]) => string
  className?: string
}

const STATUS_LABEL = new Map(STATUSES.map((item) => [item.value, item.label]))

const LINK =
  "rounded-sm outline-none hover:underline underline-offset-4 focus-visible:ring-3 focus-visible:ring-ring/50"

// Etapas compactas (rótulo e número na mesma linha). As duas primeiras ficam
// sob a marcação "Pendentes de correção", que é o mesmo número do indicador:
// assim fica claro que "Aguardando verificação" não conta como pendente.
// As etapas vêm de RESOLUTION_STAGES, as mesmas colunas de um futuro Kanban.
export function ResolutionFlow({
  byStatus,
  hrefFor,
  className,
}: ResolutionFlowProps) {
  const pending = stageCount(byStatus, { statuses: PENDING_STAGE_STATUSES })
  const pendingHref = hrefFor?.(PENDING_STAGE_STATUSES)
  const columns = "grid grid-cols-1 gap-x-4 @md:grid-cols-2 @3xl:grid-cols-4"

  return (
    <Panel title="Fluxo de resolução" className={className}>
      <div className="@container space-y-2">
        <div className={columns}>
          <p className="flex items-center justify-between gap-2 border-b border-dashed pb-1 text-sm text-muted-foreground @md:col-span-2">
            {pendingHref ? (
              <Link to={pendingHref} className={LINK}>
                Pendentes de correção
              </Link>
            ) : (
              <span>Pendentes de correção</span>
            )}
            <span className="font-semibold text-foreground tabular-nums">
              {pending}
            </span>
          </p>
        </div>

        <ol
          aria-label="Etapas do fluxo de resolução"
          className={`${columns} items-start gap-y-2`}
        >
          {RESOLUTION_STAGES.map((stage, index) => {
            const href = hrefFor?.(stage.statuses)
            const label = (
              <span className="flex items-center gap-2">
                <span
                  aria-hidden="true"
                  className={`size-2 shrink-0 rounded-full ${stage.dot}`}
                />
                {stage.label}
              </span>
            )

            return (
              <li
                key={stage.id}
                data-stage={stage.id}
                className="relative rounded-lg border bg-background px-3 py-2"
              >
                <div className="flex items-center justify-between gap-2 text-sm font-medium">
                  {href ? (
                    <Link to={href} className={LINK}>
                      {label}
                    </Link>
                  ) : (
                    label
                  )}
                  <span className="text-xl font-semibold tabular-nums">
                    {stageCount(byStatus, stage)}
                  </span>
                </div>

                {stage.statuses.length > 1 && (
                  <ul
                    aria-label={`Desdobramento de ${stage.label}`}
                    className="mt-1 flex flex-wrap gap-x-3 gap-y-0.5 text-sm text-muted-foreground"
                  >
                    {stage.statuses.map((status) => {
                      const name = STATUS_LABEL.get(status) ?? status
                      const sub = hrefFor?.([status])

                      return (
                        <li key={status} className="flex items-center gap-1">
                          {sub ? (
                            <Link to={sub} className={LINK}>
                              {name}
                            </Link>
                          ) : (
                            <span>{name}</span>
                          )}
                          <span className="font-medium text-foreground tabular-nums">
                            {byStatus[status]}
                          </span>
                        </li>
                      )
                    })}
                  </ul>
                )}

                {index < RESOLUTION_STAGES.length - 1 && (
                  <ChevronRight
                    aria-hidden="true"
                    className="absolute top-4.5 -right-4 hidden size-4 -translate-y-1/2 text-muted-foreground @3xl:block"
                  />
                )}
              </li>
            )
          })}
        </ol>
      </div>
    </Panel>
  )
}
