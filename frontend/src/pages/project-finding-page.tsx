import {
  Archive,
  ArchiveRestore,
  ChevronLeft,
  Pencil,
  Trash2,
} from "lucide-react"
import { useState } from "react"
import { Link, useNavigate, useParams } from "react-router"

import { Button } from "@/components/ui/button"
import { useCurrentUser } from "@/features/auth/use-current-user"
import { useOwaspCatalog } from "@/features/catalog/use-owasp-catalog"
import { FindingEvidence } from "@/features/evidence/finding-evidence"
import { SeverityBadge, StatusBadge } from "@/features/findings/badges"
import {
  ArchiveFindingDialog,
  RestoreFindingDialog,
} from "@/features/findings/archive-finding-dialog"
import { DeleteFindingDialog } from "@/features/findings/delete-finding-dialog"
import { formatDateTime } from "@/features/findings/date-time"
import { FindingDetails } from "@/features/findings/finding-details"
import { FindingFormSheet } from "@/features/findings/finding-form-sheet"
import { FindingHistory } from "@/features/findings/finding-history"
import { FindingStatusControl } from "@/features/findings/finding-status-control"
import {
  canArchiveFinding,
  canDeleteFinding,
  canWriteFindings,
} from "@/features/findings/permissions"
import { useFinding } from "@/features/findings/use-finding"
import { useProject } from "@/features/projects/use-project"

export function ProjectFindingPage() {
  const { projectId = "", findingId = "" } = useParams()
  const navigate = useNavigate()
  const listPath = `/projects/${projectId}/findings`

  const project = useProject(projectId)
  const finding = useFinding(projectId, findingId)
  // Só enfeita a categoria: se falhar, fica o código.
  const owaspNames = useOwaspCatalog().data
  const { data: user } = useCurrentUser()

  const [editing, setEditing] = useState(false)
  const [deleting, setDeleting] = useState(false)
  const [archiving, setArchiving] = useState(false)
  const [restoring, setRestoring] = useState(false)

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

  if (finding.error) {
    return (
      <div className="space-y-3 p-4 md:p-8">
        <p role="alert" className="text-destructive">
          {finding.error.message}
        </p>
        <Link to={listPath} className="underline underline-offset-4">
          Voltar para os achados
        </Link>
      </div>
    )
  }

  if (!finding.data) {
    return (
      <p role="status" className="p-4 text-muted-foreground md:p-8">
        Carregando…
      </p>
    )
  }

  const current = finding.data
  const isArchived = Boolean(current.archivedAt)
  const canWrite = user ? canWriteFindings(user) : false
  const canArchive =
    user && project.data
      ? canArchiveFinding(user, project.data, current)
      : false
  const canDelete = user ? canDeleteFinding(user) : false

  return (
    <div className="space-y-6 p-4 md:p-8">
      <header className="flex flex-wrap items-start justify-between gap-3">
        <div className="space-y-2">
          <Link
            to={listPath}
            className="inline-flex items-center gap-1 text-sm text-muted-foreground underline underline-offset-4"
          >
            <ChevronLeft className="size-4" aria-hidden="true" />
            Voltar para os achados
          </Link>
          <h1 className="text-2xl font-semibold">{current.title}</h1>
          <div className="flex flex-wrap items-center gap-2">
            <SeverityBadge severity={current.severity} />
            <StatusBadge status={current.status} />
          </div>
          {project.data && (
            <p className="text-sm text-muted-foreground">{project.data.name}</p>
          )}
        </div>
        {canWrite && (
          <div className="flex flex-wrap gap-2">
            {!isArchived && (
              <Button variant="outline" onClick={() => setEditing(true)}>
                <Pencil data-icon="inline-start" />
                Editar
              </Button>
            )}
            {canArchive &&
              (isArchived ? (
                <Button variant="outline" onClick={() => setRestoring(true)}>
                  <ArchiveRestore data-icon="inline-start" />
                  Restaurar
                </Button>
              ) : (
                <Button variant="outline" onClick={() => setArchiving(true)}>
                  <Archive data-icon="inline-start" />
                  Arquivar
                </Button>
              ))}
            {canDelete && (
              <Button variant="outline" onClick={() => setDeleting(true)}>
                <Trash2 data-icon="inline-start" />
                Excluir de vez
              </Button>
            )}
          </div>
        )}
      </header>

      {isArchived && (
        <section
          role="status"
          className="space-y-1 rounded-xl border border-dashed bg-muted/40 p-4"
        >
          <p className="flex items-center gap-2 font-medium">
            <Archive className="size-4" aria-hidden="true" />
            Achado arquivado
          </p>
          <p className="text-sm text-muted-foreground tabular-nums">
            {current.archivedBy ? `por ${current.archivedBy.fullname} · ` : ""}
            {formatDateTime(current.archivedAt ?? "")}
          </p>
          {current.archiveReason && (
            <blockquote className="border-l-2 pl-3 text-sm whitespace-pre-line">
              {current.archiveReason}
            </blockquote>
          )}
          <p className="text-xs text-muted-foreground">
            Não aparece nas listas, no painel nem no relatório. Para editar ou
            mudar o status, restaure.
          </p>
        </section>
      )}

      {canWrite && !isArchived && (
        <FindingStatusControl projectId={projectId} finding={current} />
      )}

      <FindingDetails finding={current} owaspNames={owaspNames} />

      <FindingEvidence
        key={`evidence-${current.id}`}
        projectId={projectId}
        findingId={current.id}
        user={user}
        project={project.data}
        archived={isArchived}
      />

      <FindingHistory
        key={current.id}
        projectId={projectId}
        findingId={current.id}
      />

      {editing && (
        <FindingFormSheet
          projectId={projectId}
          finding={current}
          onClose={() => setEditing(false)}
        />
      )}
      {deleting && (
        <DeleteFindingDialog
          projectId={projectId}
          finding={current}
          onClose={() => setDeleting(false)}
          onDeleted={() => void navigate(listPath)}
        />
      )}
      {archiving && (
        <ArchiveFindingDialog
          projectId={projectId}
          finding={current}
          onClose={() => setArchiving(false)}
        />
      )}
      {restoring && (
        <RestoreFindingDialog
          projectId={projectId}
          finding={current}
          onClose={() => setRestoring(false)}
        />
      )}
    </div>
  )
}
