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

import type { Evidence } from "./types"
import { useDeleteEvidence } from "./use-evidence-mutations"

type DeleteEvidenceDialogProps = {
  projectId: string
  findingId: string
  evidence: Evidence
  onClose: () => void
}

export function DeleteEvidenceDialog({
  projectId,
  findingId,
  evidence,
  onClose,
}: DeleteEvidenceDialogProps) {
  const remove = useDeleteEvidence(projectId, findingId)

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !remove.isPending) onClose()
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir evidência?</AlertDialogTitle>
          <AlertDialogDescription>
            “{evidence.originalName}” será excluída do achado, e o arquivo sai
            do servidor. Não dá para desfazer.
          </AlertDialogDescription>
        </AlertDialogHeader>

        {remove.error && (
          <p role="alert" className="text-sm text-destructive">
            {remove.error.message}
          </p>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={remove.isPending}>
            Cancelar
          </AlertDialogCancel>
          <Button
            variant="destructive"
            disabled={remove.isPending}
            onClick={() => remove.mutate(evidence.id, { onSuccess: onClose })}
          >
            {remove.isPending ? "Excluindo…" : "Excluir"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
