import {
  Archive,
  ArchiveRestore,
  ChevronLeft,
  Pencil,
  Plus,
  Trash2,
} from "lucide-react"
import { useEffect, useState } from "react"
import { Link, useParams, useSearchParams } from "react-router"

import { FormField } from "@/components/form-field"
import { PaginationControls } from "@/components/pagination-controls"
import { Button } from "@/components/ui/button"
import { useCurrentUser } from "@/features/auth/use-current-user"
import {
  ArchiveFindingDialog,
  RestoreFindingDialog,
} from "@/features/findings/archive-finding-dialog"
import { DeleteFindingDialog } from "@/features/findings/delete-finding-dialog"
import {
  FindingFilters,
  type FilterKey,
} from "@/features/findings/finding-filters"
import { FindingFormSheet } from "@/features/findings/finding-form-sheet"
import { FindingListTable } from "@/features/findings/finding-list-table"
import {
  parseOwasp,
  parseSeverity,
  parseStale,
  parseStatusList,
} from "@/features/findings/filters"
import { useOwaspCatalog } from "@/features/catalog/use-owasp-catalog"
import {
  canArchiveFinding,
  canDeleteFinding,
  canWriteFindings,
} from "@/features/findings/permissions"
import type { Finding } from "@/features/findings/types"
import { useFindings } from "@/features/findings/use-findings"
import { ProjectTabs } from "@/features/projects/project-tabs"
import { useProject } from "@/features/projects/use-project"
import { useDebouncedValue } from "@/hooks/use-debounced-value"

const PAGE_SIZE = 10
const SEARCH_DELAY_MS = 300

// Página inválida na URL (?page=abc, 0, -1) vira a primeira.
function parsePage(value: string | null): number {
  const page = Number(value)

  return Number.isInteger(page) && page >= 1 ? page : 1
}

export function ProjectFindingsPage() {
  const { projectId = "" } = useParams()
  const project = useProject(projectId)

  const [searchParams, setSearchParams] = useSearchParams()
  const page = parsePage(searchParams.get("page"))
  const severity = parseSeverity(searchParams.get("severity"))
  const status = parseStatusList(searchParams.get("status"))
  const owasp = parseOwasp(searchParams.get("owasp"))
  // Só para mostrar o nome da categoria no filtro; sem ele, fica o código.
  const owaspNames = useOwaspCatalog().data
  const overdue = searchParams.get("overdue") === "true"
  const staleDays = parseStale(searchParams.get("stale"))
  const search = searchParams.get("search") ?? ""
  const archived = searchParams.get("archived") === "true"

  const [term, setTerm] = useState(search)
  const debouncedTerm = useDebouncedValue(term, SEARCH_DELAY_MS).trim()

  // A busca mudou: volta para a primeira página, sem empilhar histórico.
  useEffect(() => {
    if (debouncedTerm === search) return

    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current)

        params.delete("page")
        if (debouncedTerm) params.set("search", debouncedTerm)
        else params.delete("search")

        return params
      },
      { replace: true },
    )
  }, [debouncedTerm, search, setSearchParams])

  function goToPage(next: number) {
    setSearchParams((current) => {
      const params = new URLSearchParams(current)

      if (next > 1) params.set("page", String(next))
      else params.delete("page")

      return params
    })
  }

  // Mudou um filtro: volta para a primeira página.
  function changeFilter(key: FilterKey, value: string | undefined) {
    setSearchParams((current) => {
      const params = new URLSearchParams(current)

      params.delete("page")
      if (value) params.set(key, value)
      else params.delete(key)

      return params
    })
  }

  const { data, isPending, error, refetch, isPlaceholderData } = useFindings(
    projectId,
    {
      page,
      pageSize: PAGE_SIZE,
      severity,
      status,
      owaspCategory: owasp,
      search,
      overdue: overdue || undefined,
      staleDays,
      archived: archived || undefined,
    },
  )

  const isFiltered =
    search !== "" ||
    severity !== undefined ||
    status !== undefined ||
    owasp !== undefined ||
    overdue ||
    staleDays !== undefined
  const isEmpty = data !== undefined && data.data.length === 0
  const outOfRange = isEmpty && data.meta.total > 0
  const emptyMessage = isFiltered
    ? "Nenhum achado encontrado com esse filtro."
    : archived
      ? "Nenhum achado arquivado."
      : "Nenhum achado ainda."

  const { data: user } = useCurrentUser()
  const canWrite = user ? canWriteFindings(user) : false
  // "new" abre o formulário de criação; um achado abre o de edição.
  const [editing, setEditing] = useState<Finding | "new" | null>(null)
  const [deleting, setDeleting] = useState<Finding | null>(null)
  const [archiving, setArchiving] = useState<Finding | null>(null)
  const [restoring, setRestoring] = useState<Finding | null>(null)

  // Leitor só consulta: sem coluna de ações. Um achado arquivado não se edita:
  // só se restaura (ou, para o ADMIN, se exclui de vez).
  const renderActions = canWrite
    ? (finding: Finding) => (
        <div className="flex justify-end gap-1">
          {!finding.archivedAt && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Editar ${finding.title}`}
              onClick={() => setEditing(finding)}
            >
              <Pencil />
            </Button>
          )}
          {user &&
            project.data &&
            canArchiveFinding(user, project.data, finding) &&
            (!finding.archivedAt ? (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Arquivar ${finding.title}`}
                onClick={() => setArchiving(finding)}
              >
                <Archive />
              </Button>
            ) : (
              <Button
                variant="ghost"
                size="icon-sm"
                aria-label={`Restaurar ${finding.title}`}
                onClick={() => setRestoring(finding)}
              >
                <ArchiveRestore />
              </Button>
            ))}
          {user && canDeleteFinding(user) && (
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Excluir ${finding.title}`}
              onClick={() => setDeleting(finding)}
            >
              <Trash2 />
            </Button>
          )}
        </div>
      )
    : undefined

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

  return (
    <div className="space-y-6 p-4 md:p-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-1">
          <Link
            to={`/projects/${projectId}`}
            className="inline-flex items-center gap-1 text-sm text-muted-foreground underline underline-offset-4"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            Voltar para o projeto
          </Link>
          <h1 className="text-2xl font-semibold">
            {archived ? "Achados arquivados" : "Achados"}
          </h1>
          {project.data && (
            <p className="text-sm text-muted-foreground">{project.data.name}</p>
          )}
        </div>
        {canWrite && (
          <Button onClick={() => setEditing("new")}>
            <Plus data-icon="inline-start" />
            Novo achado
          </Button>
        )}
      </header>
      <ProjectTabs projectId={projectId} />

      <div className="flex flex-wrap items-end gap-4">
        <div className="w-full max-w-sm">
          <FormField
            label="Buscar por título"
            type="search"
            autoComplete="off"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
          />
        </div>
        <FindingFilters
          severity={severity}
          status={status}
          overdue={overdue}
          staleDays={staleDays}
          archived={archived}
          onChange={changeFilter}
        />
        {owasp && (
          <p className="flex h-8 items-center gap-2 rounded-lg border px-2 text-sm">
            <span>
              Categoria OWASP:{" "}
              <span className="font-medium">
                {owasp}
                {owaspNames?.get(owasp) ? ` · ${owaspNames.get(owasp)}` : ""}
              </span>
            </span>
            <Button
              variant="ghost"
              size="xs"
              onClick={() => changeFilter("owasp", undefined)}
            >
              Remover filtro
            </Button>
          </p>
        )}
      </div>

      {isPending && (
        <p role="status" className="text-muted-foreground">
          Carregando…
        </p>
      )}

      {error && (
        <div className="space-y-2">
          <p role="alert" className="text-destructive">
            {error.message}
          </p>
          <Button variant="outline" onClick={() => void refetch()}>
            Tentar de novo
          </Button>
        </div>
      )}

      {data && (
        <div
          aria-busy={isPlaceholderData}
          className={isPlaceholderData ? "opacity-60" : undefined}
        >
          {isEmpty ? (
            <div className="space-y-2">
              <p className="text-muted-foreground">
                {outOfRange ? "Nenhum achado nesta página." : emptyMessage}
              </p>
              {outOfRange && (
                <Button variant="outline" onClick={() => goToPage(1)}>
                  Ir para a primeira página
                </Button>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                {data.meta.total} {data.meta.total === 1 ? "achado" : "achados"}
                {archived &&
                  (data.meta.total === 1 ? " arquivado" : " arquivados")}
              </p>
              <FindingListTable
                findings={data.data}
                renderActions={renderActions}
              />
              <PaginationControls
                page={data.meta.page}
                totalPages={data.meta.totalPages}
                onPageChange={goToPage}
              />
            </div>
          )}
        </div>
      )}

      {editing && (
        <FindingFormSheet
          projectId={projectId}
          finding={editing === "new" ? undefined : editing}
          onClose={() => setEditing(null)}
        />
      )}
      {deleting && (
        <DeleteFindingDialog
          projectId={projectId}
          finding={deleting}
          onClose={() => setDeleting(null)}
        />
      )}
      {archiving && (
        <ArchiveFindingDialog
          projectId={projectId}
          finding={archiving}
          onClose={() => setArchiving(null)}
        />
      )}
      {restoring && (
        <RestoreFindingDialog
          projectId={projectId}
          finding={restoring}
          onClose={() => setRestoring(null)}
        />
      )}
    </div>
  )
}
