import { Download, FileImage, FileText, Trash2 } from "lucide-react"
import { useId, useState } from "react"

import { Button, buttonVariants } from "@/components/ui/button"
import type { User } from "@/features/auth/types"
import { formatDateTime } from "@/features/findings/date-time"
import type { Project } from "@/features/projects/types"

import { evidenceDownloadUrl } from "./api"
import { DeleteEvidenceDialog } from "./delete-evidence-dialog"
import { EvidenceUpload } from "./evidence-upload"
import {
  evidenceTypeLabel,
  formatFileSize,
  MAX_EVIDENCE_PER_FINDING,
} from "./labels"
import { canDeleteEvidence, canUploadEvidence } from "./permissions"
import type { Evidence } from "./types"
import { useEvidence } from "./use-evidence"

type EvidenceListProps = {
  projectId: string
  findingId: string
  // Enquanto não carregam, ninguém vê o botão de excluir. O null é o "sem
  // sessão" do useCurrentUser.
  user?: User | null
  project?: Project
}

type EvidenceItemProps = {
  evidence: Evidence
  downloadUrl: string
  canDelete: boolean
  onDelete: () => void
}

function EvidenceItem({
  evidence,
  downloadUrl,
  canDelete,
  onDelete,
}: EvidenceItemProps) {
  const Icon = evidence.mimeType.startsWith("image/") ? FileImage : FileText

  return (
    <li className="flex flex-wrap items-center justify-between gap-3 border-b py-3 first:pt-0 last:border-b-0 last:pb-0">
      <div className="min-w-0 space-y-1">
        <p className="flex items-center gap-2 text-sm font-medium">
          <Icon
            className="size-4 shrink-0 text-muted-foreground"
            aria-hidden="true"
          />
          <span className="break-all">{evidence.originalName}</span>
        </p>
        <p className="text-xs text-muted-foreground tabular-nums">
          {evidenceTypeLabel(evidence.mimeType)} ·{" "}
          {formatFileSize(evidence.size)} · por {evidence.uploadedBy.fullname} ·{" "}
          {formatDateTime(evidence.createdAt)}
        </p>
      </div>

      <div className="flex gap-2">
        {/* Link direto para a API, como o relatório: o back responde como
            anexo, e a outra aba evita que um erro tire a pessoa do app. */}
        <a
          href={downloadUrl}
          target="_blank"
          rel="noopener noreferrer"
          aria-label={`Baixar ${evidence.originalName}`}
          className={buttonVariants({ variant: "outline", size: "sm" })}
        >
          <Download data-icon="inline-start" />
          Baixar
        </a>
        {canDelete && (
          <Button
            variant="outline"
            size="sm"
            aria-label={`Excluir ${evidence.originalName}`}
            onClick={onDelete}
          >
            <Trash2 data-icon="inline-start" />
            Excluir
          </Button>
        )}
      </div>
    </li>
  )
}

// O back devolve da mais antiga à mais nova, no máximo 10 por achado.
export function EvidenceList({
  projectId,
  findingId,
  user,
  project,
}: EvidenceListProps) {
  const headingId = useId()
  const evidence = useEvidence(projectId, findingId)
  const [deleting, setDeleting] = useState<Evidence | null>(null)
  const canUpload = user ? canUploadEvidence(user) : false

  return (
    <section
      aria-labelledby={headingId}
      className="space-y-2 rounded-xl border bg-card p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-baseline gap-2">
          <h2 id={headingId} className="font-medium">
            Evidências
          </h2>
          {evidence.data && (
            <p className="text-xs text-muted-foreground tabular-nums">
              {evidence.data.length} de {MAX_EVIDENCE_PER_FINDING}
            </p>
          )}
        </div>
        {/* Só com a lista carregada: o botão depende de quantas já existem. */}
        {canUpload && evidence.data && (
          <EvidenceUpload
            projectId={projectId}
            findingId={findingId}
            full={evidence.data.length >= MAX_EVIDENCE_PER_FINDING}
          />
        )}
      </div>

      {evidence.error ? (
        <p role="alert" className="text-sm text-destructive">
          {evidence.error.message}
        </p>
      ) : !evidence.data ? (
        <p role="status" className="text-sm text-muted-foreground">
          Carregando evidências…
        </p>
      ) : evidence.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhuma evidência enviada.
        </p>
      ) : (
        <ul>
          {evidence.data.map((item) => (
            <EvidenceItem
              key={item.id}
              evidence={item}
              downloadUrl={evidenceDownloadUrl(projectId, findingId, item.id)}
              canDelete={
                user && project ? canDeleteEvidence(user, project, item) : false
              }
              onDelete={() => setDeleting(item)}
            />
          ))}
        </ul>
      )}

      {deleting && (
        <DeleteEvidenceDialog
          projectId={projectId}
          findingId={findingId}
          evidence={deleting}
          onClose={() => setDeleting(null)}
        />
      )}
    </section>
  )
}
