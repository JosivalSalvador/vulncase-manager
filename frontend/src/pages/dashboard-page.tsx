import { RefreshCw } from "lucide-react"
import { Link, useSearchParams } from "react-router"

import { FormSelect } from "@/components/form-select"
import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"
import { findingsHref, PENDING_STATUSES } from "@/features/findings/filters"
import { PriorityFindings } from "@/features/projects/summary-panels"
import { AttentionPanel } from "@/features/stats/attention-panel"
import { KpiCards, type KpiValues } from "@/features/stats/kpi-cards"
import { PanelError } from "@/features/stats/panel"
import { ProjectMonogram } from "@/features/stats/project-identity"
import { ProjectsTable } from "@/features/stats/projects-table"
import { ResolutionFlow } from "@/features/stats/resolution-flow"
import { SeverityChart } from "@/features/stats/severity-chart"
import type { ProjectStats } from "@/features/stats/types"
import { useOverallStats } from "@/features/stats/use-overall-stats"
import { useProjectStats } from "@/features/stats/use-project-stats"

const timeFormat = new Intl.DateTimeFormat("pt-BR", {
  hour: "2-digit",
  minute: "2-digit",
})

// Os números do projeto no mesmo formato dos indicadores gerais.
function kpisOfProject(stats: ProjectStats): KpiValues {
  return { ...stats, openCritical: stats.openBySeverity.CRITICAL }
}

export function DashboardPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const overall = useOverallStats()

  // ?project=<id> escolhe um projeto. Um id que a pessoa não vê vale "todos".
  const requested = searchParams.get("project") ?? ""
  const selected = overall.data?.projects.find(
    (project) => project.id === requested,
  )
  const projectId = selected?.id ?? ""
  const projectStats = useProjectStats(projectId, projectId !== "")

  function selectProject(id: string) {
    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current)

        if (id) params.set("project", id)
        else params.delete("project")

        return params
      },
      { replace: true },
    )
  }

  // O recorte ativo: todos os projetos ou só o escolhido.
  const active = selected ? projectStats : overall
  const scope = selected
    ? projectStats.data && {
        kpis: kpisOfProject(projectStats.data),
        openBySeverity: projectStats.data.openBySeverity,
        byStatus: projectStats.data.byStatus,
      }
    : overall.data && {
        kpis: overall.data.totals,
        openBySeverity: overall.data.totals.openBySeverity,
        byStatus: overall.data.totals.byStatus,
      }

  const projectCount = overall.data?.projects.length ?? 0

  const refresh = (
    <p className="flex items-center gap-1 text-sm text-muted-foreground">
      <span>Atualizado às {timeFormat.format(active.dataUpdatedAt)}</span>
      <Button
        variant="ghost"
        size="icon-sm"
        aria-label="Atualizar os números"
        disabled={active.isFetching}
        onClick={() => {
          void overall.refetch()
          if (selected) void projectStats.refetch()
        }}
      >
        <RefreshCw className={active.isFetching ? "animate-spin" : ""} />
      </Button>
    </p>
  )

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 p-4 md:p-6">
      {/* Cabeçalho numa linha só: título, atualização e recorte. */}
      <header className="flex flex-wrap items-center justify-between gap-x-4 gap-y-2">
        <h1 className="text-2xl font-semibold">Dashboard</h1>
        <div className="flex flex-wrap items-center gap-x-3 gap-y-2">
          {scope && refresh}
          {overall.data && projectCount > 0 && (
            <div className="w-full sm:w-60">
              <FormSelect
                label="Projeto"
                hideLabel
                value={projectId}
                onChange={(event) => selectProject(event.target.value)}
              >
                <option value="">Todos os projetos</option>
                {overall.data.projects.map((project) => (
                  <option key={project.id} value={project.id}>
                    {project.name}
                  </option>
                ))}
              </FormSelect>
            </div>
          )}
          {selected && (
            <Link
              to={`/projects/${selected.id}`}
              className="inline-flex items-center gap-1.5 rounded-sm text-sm font-medium underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
            >
              <ProjectMonogram
                id={selected.id}
                name={selected.name}
                size="xs"
              />
              Abrir projeto
            </Link>
          )}
        </div>
      </header>

      {overall.error && (
        <PanelError
          message={overall.error.message}
          onRetry={() => void overall.refetch()}
        />
      )}

      {selected && projectStats.error && (
        <PanelError
          message={projectStats.error.message}
          onRetry={() => void projectStats.refetch()}
        />
      )}

      {!scope && !active.error && (
        <div role="status" className="space-y-5">
          <span className="sr-only">Carregando…</span>
          <div className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4">
            {Array.from({ length: 4 }, (_, index) => (
              <Skeleton key={index} className="h-28 rounded-xl" />
            ))}
          </div>
          <Skeleton className="h-48 rounded-xl" />
        </div>
      )}

      {scope && (
        <>
          <KpiCards
            values={scope.kpis}
            links={
              selected
                ? {
                    open: findingsHref(selected.id, {
                      status: PENDING_STATUSES,
                    }),
                    openCritical: findingsHref(selected.id, {
                      severity: "CRITICAL",
                      status: PENDING_STATUSES,
                    }),
                    overdue: findingsHref(selected.id, { overdue: true }),
                    stale: findingsHref(selected.id, {
                      staleDays: scope.kpis.staleDays,
                    }),
                  }
                : undefined
            }
          />

          {selected ? (
            <PriorityFindings
              projectId={selected.id}
              title="Atenção prioritária"
            />
          ) : (
            overall.data && (
              <>
                <ProjectsTable projects={overall.data.projects} />
                <AttentionPanel
                  projects={overall.data.projects}
                  staleDays={scope.kpis.staleDays}
                />
              </>
            )
          )}

          {/* Análise: lado a lado quando cabe, cada um com a própria altura. */}
          <div className="grid items-start gap-4 xl:grid-cols-5">
            <ResolutionFlow
              byStatus={scope.byStatus}
              hrefFor={
                selected
                  ? (statuses) =>
                      findingsHref(selected.id, { status: statuses })
                  : undefined
              }
              className="xl:col-span-3"
            />
            <SeverityChart
              counts={scope.openBySeverity}
              hrefFor={
                selected
                  ? (severity) =>
                      findingsHref(selected.id, {
                        severity,
                        status: PENDING_STATUSES,
                      })
                  : undefined
              }
              className="xl:col-span-2"
            />
          </div>
        </>
      )}
    </div>
  )
}
