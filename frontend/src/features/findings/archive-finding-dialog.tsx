import { useState } from "react"

import { FormTextarea } from "@/components/form-textarea"
import {
  AlertDialog,
  AlertDialogCancel,
  AlertDialogContent,
  AlertDialogDescription,
  AlertDialogFooter,
  AlertDialogHeader,
  AlertDialogTitle,
} from "@/components/ui/alert-dialog"
import { Button } from "@/components/ui/button"

import type { Finding } from "./types"
import { useArchiveFinding, useRestoreFinding } from "./use-finding-mutations"

// Mesmos limites do back (archiveFindingSchema e restoreFindingSchema).
const TEXT_MIN = 5
const TEXT_MAX = 1000

type ArchiveDialogProps = {
  projectId: string
  finding: Pick<Finding, "id" | "title">
  onClose: () => void
  // Só quando a ação deu certo (cancelar não chama).
  onDone?: () => void
}

// Arquivar pede o motivo: é ele que explica, depois, por que o achado sumiu
// das listas. O registro, o histórico e as evidências continuam guardados.
export function ArchiveFindingDialog({
  projectId,
  finding,
  onClose,
  onDone,
}: ArchiveDialogProps) {
  const archive = useArchiveFinding(projectId)
  const [reason, setReason] = useState("")
  const [error, setError] = useState<string | null>(null)

  function submit() {
    const trimmed = reason.trim()
    if (trimmed === "") {
      setError("Explique por que o achado está sendo arquivado.")
      return
    }
    if (trimmed.length < TEXT_MIN) {
      setError(`Escreva pelo menos ${TEXT_MIN} caracteres.`)
      return
    }
    setError(null)

    archive.mutate(
      { id: finding.id, reason: trimmed },
      {
        onSuccess: () => {
          onDone?.()
          onClose()
        },
      },
    )
  }

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !archive.isPending) onClose()
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Arquivar achado?</AlertDialogTitle>
          <AlertDialogDescription>
            “{finding.title}” sai das listas, do painel e do relatório, mas o
            histórico e as evidências ficam guardados. Dá para restaurar depois.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <FormTextarea
          label="Motivo"
          rows={3}
          maxLength={TEXT_MAX}
          required
          placeholder="Ex.: registro repetido, fora do escopo do projeto…"
          value={reason}
          disabled={archive.isPending}
          error={error ?? undefined}
          onChange={(event) => {
            setReason(event.target.value)
            setError(null)
          }}
        />

        {archive.error && (
          <p role="alert" className="text-sm text-destructive">
            {archive.error.message}
          </p>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={archive.isPending}>
            Cancelar
          </AlertDialogCancel>
          <Button disabled={archive.isPending} onClick={submit}>
            {archive.isPending ? "Arquivando…" : "Arquivar"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}

// Restaurar devolve o achado às listas. O comentário é opcional.
export function RestoreFindingDialog({
  projectId,
  finding,
  onClose,
  onDone,
}: ArchiveDialogProps) {
  const restore = useRestoreFinding(projectId)
  const [note, setNote] = useState("")
  const [error, setError] = useState<string | null>(null)

  function submit() {
    const trimmed = note.trim()
    if (trimmed !== "" && trimmed.length < TEXT_MIN) {
      setError(`Escreva pelo menos ${TEXT_MIN} caracteres.`)
      return
    }
    setError(null)

    restore.mutate(
      { id: finding.id, note: trimmed || undefined },
      {
        onSuccess: () => {
          onDone?.()
          onClose()
        },
      },
    )
  }

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !restore.isPending) onClose()
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Restaurar achado?</AlertDialogTitle>
          <AlertDialogDescription>
            “{finding.title}” volta para as listas, o painel e o relatório, com
            o mesmo status de antes.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <FormTextarea
          label="Comentário (opcional)"
          rows={3}
          maxLength={TEXT_MAX}
          value={note}
          disabled={restore.isPending}
          error={error ?? undefined}
          onChange={(event) => {
            setNote(event.target.value)
            setError(null)
          }}
        />

        {restore.error && (
          <p role="alert" className="text-sm text-destructive">
            {restore.error.message}
          </p>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={restore.isPending}>
            Cancelar
          </AlertDialogCancel>
          <Button disabled={restore.isPending} onClick={submit}>
            {restore.isPending ? "Restaurando…" : "Restaurar"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
