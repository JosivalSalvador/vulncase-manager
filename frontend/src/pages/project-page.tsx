import { ChevronLeft } from "lucide-react"
import { Link, useParams } from "react-router"

import { Skeleton } from "@/components/ui/skeleton"
import { useOwaspCatalog } from "@/features/catalog/use-owasp-catalog"
import { findingsHref, PENDING_STATUSES } from "@/features/findings/filters"
import { ProjectTabs } from "@/features/projects/project-tabs"
import { ReportDownloads } from "@/features/projects/report-downloads"
import {
  PriorityFindings,
  SummaryHighlights,
} from "@/features/projects/summary-panels"
import { useProject } from "@/features/projects/use-project"
import { KpiCards } from "@/features/stats/kpi-cards"
import { OwaspBars } from "@/features/stats/owasp-bars"
import { PanelError } from "@/features/stats/panel"
import { ProjectMonogram } from "@/features/stats/project-identity"
import { ResolutionFlow } from "@/features/stats/resolution-flow"
import { SeverityChart } from "@/features/stats/severity-chart"
import { useProjectStats } from "@/features/stats/use-project-stats"

export function ProjectPage() {
  const { projectId = "" } = useParams()
  const project = useProject(projectId)
  const stats = useProjectStats(projectId)
  // Só enfeita o ranking: se falhar, ficam os códigos.
  const owaspNames = useOwaspCatalog().data

  // Sem o projeto (não existe ou sem acesso), o resto da página não faz sentido.
  if (project.error) {
    return (
      <div className="space-y-3 p-4 md:p-8">
        <p role="alert" className="text-destructive">
          {project.error.message}
        </p>
        <Link to="/projects" className="underline underline-offset-4">
          Voltar para os projetos
        </Link>
      </div>
    )
  }

  const name = project.data?.name ?? "Projeto"

  return (
    <div className="mx-auto max-w-[1440px] space-y-5 p-4 md:p-6">
      <div className="space-y-3">
        <Link
          to="/projects"
          className="inline-flex items-center gap-1 rounded-sm text-sm text-muted-foreground underline-offset-4 outline-none hover:text-foreground hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
        >
          <ChevronLeft className="size-4" aria-hidden="true" />
          Voltar para projetos
        </Link>
        <header className="flex flex-wrap items-start justify-between gap-4">
          <div className="flex min-w-0 items-start gap-3">
            {project.data ? (
              <ProjectMonogram
                id={projectId}
                name={project.data.name}
                size="lg"
              />
            ) : (
              <Skeleton className="size-12 rounded-lg" />
            )}
            <div className="min-w-0 space-y-1">
              <h1 className="text-2xl font-semibold">{name}</h1>
              {project.data?.description && (
                <p className="max-w-prose text-sm text-muted-foreground">
                  {project.data.description}
                </p>
              )}
            </div>
          </div>
          <ReportDownloads projectId={projectId} />
        </header>
        <ProjectTabs projectId={projectId} />
      </div>

      {stats.isPending && (
        <div
          role="status"
          className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
        >
          <span className="sr-only">Carregando…</span>
          {Array.from({ length: 4 }, (_, index) => (
            <Skeleton key={index} className="h-28 rounded-xl" />
          ))}
        </div>
      )}

      {stats.error && (
        <PanelError
          message={stats.error.message}
          onRetry={() => void stats.refetch()}
        />
      )}

      {stats.data && (
        <section aria-label="Situação atual" className="space-y-2">
          <KpiCards
            values={{
              ...stats.data,
              openCritical: stats.data.openBySeverity.CRITICAL,
            }}
            links={{
              open: findingsHref(projectId, { status: PENDING_STATUSES }),
              openCritical: findingsHref(projectId, {
                severity: "CRITICAL",
                status: PENDING_STATUSES,
              }),
              overdue: findingsHref(projectId, { overdue: true }),
              stale: findingsHref(projectId, {
                staleDays: stats.data.staleDays,
              }),
            }}
          />
        </section>
      )}

      {/* O que fazer agora: a lista e os pontos que os números não mostram. */}
      <div className="grid items-start gap-4 lg:grid-cols-3">
        <PriorityFindings projectId={projectId} className="lg:col-span-2" />
        <SummaryHighlights projectId={projectId} />
      </div>

      {stats.data && (
        <>
          <ResolutionFlow
            byStatus={stats.data.byStatus}
            hrefFor={(statuses) =>
              findingsHref(projectId, { status: statuses })
            }
          />
          <div className="grid items-start gap-4 lg:grid-cols-2">
            <SeverityChart
              counts={stats.data.openBySeverity}
              hrefFor={(severity) =>
                findingsHref(projectId, { severity, status: PENDING_STATUSES })
              }
            />
            <OwaspBars
              projectId={projectId}
              entries={stats.data.openByOwasp}
              names={owaspNames}
            />
          </div>
        </>
      )}
    </div>
  )
}
