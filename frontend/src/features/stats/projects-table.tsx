import { ChevronRight } from "lucide-react"
import { Link } from "react-router"

import { EmptyNote, Panel } from "./panel"
import { ProjectMonogram } from "./project-identity"
import { sortByAttention } from "./sort-projects"
import type { ProjectSummary } from "./types"

// Até quantos projetos os cartões cabem bem; acima disso, tabela.
const CARD_LIMIT = 6

const SORT_NOTE =
  "Ordenados por críticos pendentes, depois vencidos, parados e pendentes."

type Metric = {
  label: string
  value: number
  // Classe do número quando ele é maior que zero.
  tone: string
}

function metricsOf(project: ProjectSummary): Metric[] {
  return [
    { label: "Pendentes", value: project.open, tone: "text-foreground" },
    {
      label: "Críticos",
      value: project.openCritical,
      tone: "text-tone-danger",
    },
    { label: "Vencidos", value: project.overdue, tone: "text-tone-warning" },
    { label: "Parados", value: project.stale, tone: "text-tone-warning" },
  ]
}

export function ProjectsTable({
  projects,
  className,
}: {
  projects: ProjectSummary[]
  className?: string
}) {
  const sorted = sortByAttention(projects)

  return (
    <Panel title="Projetos" className={className}>
      {projects.length === 0 ? (
        <EmptyNote>Você ainda não participa de nenhum projeto.</EmptyNote>
      ) : projects.length <= CARD_LIMIT ? (
        <ProjectCards projects={sorted} />
      ) : (
        <ProjectRows projects={sorted} />
      )}
    </Panel>
  )
}

function ProjectCards({ projects }: { projects: ProjectSummary[] }) {
  return (
    <ul
      aria-label="Projetos"
      className="grid grid-cols-[repeat(auto-fit,minmax(min(100%,20rem),1fr))] gap-3"
    >
      {projects.map((project) => (
        <li
          key={project.id}
          className="group relative flex flex-col gap-3 rounded-lg border bg-background p-3 transition-colors focus-within:ring-3 focus-within:ring-ring/50 hover:bg-muted/50"
        >
          <div className="flex items-start gap-3">
            <ProjectMonogram id={project.id} name={project.name} />
            <div className="min-w-0 flex-1">
              {/* O link cobre o cartão inteiro (after:inset-0). */}
              <Link
                to={`/projects/${project.id}`}
                className="block truncate font-semibold outline-none after:absolute after:inset-0 after:rounded-lg"
              >
                {project.name}
              </Link>
            </div>
            <ChevronRight
              aria-hidden="true"
              className="size-4 shrink-0 text-muted-foreground transition-transform group-hover:translate-x-0.5"
            />
          </div>
          {project.open === 0 ? (
            <p className="text-sm text-muted-foreground">
              Nenhum achado pendente.
            </p>
          ) : (
            <dl className="grid grid-cols-4 gap-2">
              {metricsOf(project).map((metric) => (
                <div key={metric.label} className="min-w-0">
                  <dt className="truncate text-sm text-muted-foreground">
                    {metric.label}
                  </dt>
                  <dd
                    className={`text-xl font-semibold tabular-nums ${
                      metric.value > 0 ? metric.tone : "text-muted-foreground"
                    }`}
                  >
                    {metric.value}
                  </dd>
                </div>
              ))}
            </dl>
          )}
        </li>
      ))}
    </ul>
  )
}

// Muitos projetos: tabela, mais fácil de comparar e de percorrer.
function ProjectRows({ projects }: { projects: ProjectSummary[] }) {
  const cell = (value: number, tone: string) => (
    <td
      className={`p-3 text-right tabular-nums ${value > 0 ? tone : "text-muted-foreground"}`}
    >
      {value}
    </td>
  )

  return (
    <div className="overflow-x-auto">
      <table className="w-full text-sm">
        <caption className="sr-only">Achados por projeto. {SORT_NOTE}</caption>
        <thead className="text-muted-foreground">
          <tr className="border-b text-right">
            <th scope="col" className="p-3 text-left font-medium">
              Projeto
            </th>
            <th scope="col" className="p-3 font-medium">
              Pendentes
            </th>
            <th scope="col" className="p-3 font-medium">
              Críticos pendentes
            </th>
            <th scope="col" className="p-3 font-medium">
              Vencidos
            </th>
            <th scope="col" className="p-3 font-medium">
              Parados
            </th>
            <th scope="col" className="p-3 font-medium">
              Aguardando verificação
            </th>
            <th scope="col" className="p-3 font-medium">
              Total
            </th>
          </tr>
        </thead>
        <tbody>
          {projects.map((project) => (
            <tr key={project.id} className="border-b last:border-0">
              <th scope="row" className="p-3 text-left font-medium">
                <span className="flex items-center gap-2">
                  <ProjectMonogram id={project.id} name={project.name} />
                  <Link
                    to={`/projects/${project.id}`}
                    className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                  >
                    {project.name}
                  </Link>
                </span>
              </th>
              {cell(project.open, "text-foreground")}
              {cell(project.openCritical, "text-tone-danger font-semibold")}
              {cell(project.overdue, "text-tone-warning font-semibold")}
              {cell(project.stale, "text-tone-warning font-semibold")}
              {cell(project.awaitingVerification, "text-foreground")}
              {cell(project.total, "text-muted-foreground")}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
