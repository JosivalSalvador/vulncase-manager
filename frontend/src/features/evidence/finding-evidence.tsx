import { Download, Trash2, Upload } from "lucide-react"
import { useId, useRef, useState } from "react"

import { Button, buttonVariants } from "@/components/ui/button"
import type { User } from "@/features/auth/types"
import { formatDateTime } from "@/features/findings/date-time"
import type { Project } from "@/features/projects/types"

import { evidenceDownloadUrl } from "./api"
import { DeleteEvidenceDialog } from "./delete-evidence-dialog"
import {
  EVIDENCE_ACCEPT,
  MAX_EVIDENCE_PER_FINDING,
  checkEvidenceFile,
  formatFileSize,
} from "./file-rules"
import { canDeleteEvidence, canUploadEvidence } from "./permissions"
import type { Evidence } from "./types"
import { useEvidence, useUploadEvidence } from "./use-evidence"

type FindingEvidenceProps = {
  projectId: string
  findingId: string
  user: User | null | undefined
  project: Project | undefined
  // Achado arquivado: o back recusa envio e exclusão (409), então a tela só
  // lista e baixa.
  archived?: boolean
}

export function FindingEvidence({
  projectId,
  findingId,
  user,
  project,
  archived = false,
}: FindingEvidenceProps) {
  const headingId = useId()
  const evidence = useEvidence(projectId, findingId)
  const upload = useUploadEvidence(projectId, findingId)
  const inputRef = useRef<HTMLInputElement>(null)
  const [fileError, setFileError] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<Evidence | null>(null)

  const count = evidence.data?.data.length ?? 0
  const full = count >= MAX_EVIDENCE_PER_FINDING
  const canWrite = !archived && (user ? canUploadEvidence(user) : false)
  const canUpload = canWrite && !full

  function pickFile(file: File | undefined) {
    upload.reset()
    if (!file) return

    const problem = checkEvidenceFile(file)
    setFileError(problem)
    if (!problem) upload.mutate(file)

    // Permite escolher o mesmo arquivo de novo depois de um erro.
    if (inputRef.current) inputRef.current.value = ""
  }

  const uploadMessage = fileError ?? upload.error?.message

  return (
    <section
      aria-labelledby={headingId}
      className="space-y-3 rounded-xl border bg-card p-4"
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h2 id={headingId} className="font-medium">
          Evidências
        </h2>
        {canUpload && (
          <>
            <input
              ref={inputRef}
              type="file"
              accept={EVIDENCE_ACCEPT}
              className="sr-only"
              aria-label="Arquivo de evidência"
              tabIndex={-1}
              onChange={(event) => pickFile(event.target.files?.[0])}
            />
            <Button
              variant="outline"
              size="sm"
              disabled={upload.isPending}
              onClick={() => inputRef.current?.click()}
            >
              <Upload data-icon="inline-start" />
              {upload.isPending ? "Enviando…" : "Enviar arquivo"}
            </Button>
          </>
        )}
      </div>

      {canWrite && (
        <p className="text-xs text-muted-foreground">
          {full
            ? `Limite de ${MAX_EVIDENCE_PER_FINDING} evidências atingido. Exclua uma para enviar outra.`
            : `PNG, JPG, WebP, GIF, PDF ou TXT, até 5 MB cada, no máximo ${MAX_EVIDENCE_PER_FINDING} por achado. O download é sempre como anexo.`}
        </p>
      )}
      {archived && (
        <p className="text-xs text-muted-foreground">
          Achado arquivado: as evidências ficam guardadas como estão. Restaure o
          achado para enviar ou excluir arquivos.
        </p>
      )}

      {uploadMessage && (
        <p role="alert" className="text-sm text-destructive">
          {uploadMessage}
        </p>
      )}

      {evidence.error ? (
        <p role="alert" className="text-sm text-destructive">
          {evidence.error.message}
        </p>
      ) : !evidence.data ? (
        <p role="status" className="text-sm text-muted-foreground">
          Carregando evidências…
        </p>
      ) : evidence.data.data.length === 0 ? (
        <p className="text-sm text-muted-foreground">
          Nenhuma evidência ainda.
        </p>
      ) : (
        <ul className="divide-y rounded-lg border">
          {evidence.data.data.map((item) => (
            <li
              key={item.id}
              className="flex flex-wrap items-center justify-between gap-2 p-3"
            >
              <div className="min-w-0">
                <p className="truncate text-sm font-medium">
                  {item.originalName}
                </p>
                <p className="text-xs text-muted-foreground tabular-nums">
                  {formatFileSize(item.size)} · {item.uploadedBy.fullname} ·{" "}
                  {formatDateTime(item.createdAt)}
                </p>
              </div>
              <div className="flex gap-1">
                <a
                  href={evidenceDownloadUrl(projectId, findingId, item.id)}
                  aria-label={`Baixar ${item.originalName}`}
                  className={buttonVariants({
                    variant: "ghost",
                    size: "icon-sm",
                  })}
                >
                  <Download />
                </a>
                {!archived &&
                  user &&
                  project &&
                  canDeleteEvidence(user, project, item) && (
                    <Button
                      variant="ghost"
                      size="icon-sm"
                      aria-label={`Excluir ${item.originalName}`}
                      onClick={() => setDeleting(item)}
                    >
                      <Trash2 />
                    </Button>
                  )}
              </div>
            </li>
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
