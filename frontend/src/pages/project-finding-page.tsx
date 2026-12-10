import { ChevronLeft, Pencil, Trash2 } from "lucide-react"
import { useState } from "react"
import { Link, useNavigate, useParams } from "react-router"

import { Button } from "@/components/ui/button"
import { useCurrentUser } from "@/features/auth/use-current-user"
import { useOwaspCatalog } from "@/features/catalog/use-owasp-catalog"
import { EvidenceList } from "@/features/evidence/evidence-list"
import { SeverityBadge, StatusBadge } from "@/features/findings/badges"
import { DeleteFindingDialog } from "@/features/findings/delete-finding-dialog"
import { FindingDetails } from "@/features/findings/finding-details"
import { FindingFormSheet } from "@/features/findings/finding-form-sheet"
import { FindingHistory } from "@/features/findings/finding-history"
import { FindingStatusControl } from "@/features/findings/finding-status-control"
import {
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
  const canWrite = user ? canWriteFindings(user) : false
  const canDelete =
    user && project.data ? canDeleteFinding(user, project.data, current) : false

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
            <Button variant="outline" onClick={() => setEditing(true)}>
              <Pencil data-icon="inline-start" />
              Editar
            </Button>
            {canDelete && (
              <Button variant="outline" onClick={() => setDeleting(true)}>
                <Trash2 data-icon="inline-start" />
                Excluir
              </Button>
            )}
          </div>
        )}
      </header>

      {canWrite && (
        <FindingStatusControl projectId={projectId} finding={current} />
      )}

      <FindingDetails finding={current} owaspNames={owaspNames} />

      <EvidenceList
        key={current.id}
        projectId={projectId}
        findingId={current.id}
        user={user}
        project={project.data}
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
    </div>
  )
}
