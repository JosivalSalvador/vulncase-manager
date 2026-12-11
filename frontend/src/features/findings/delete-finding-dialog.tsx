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
import { useDeleteFinding } from "./use-finding-mutations"

type DeleteFindingDialogProps = {
  projectId: string
  finding: Finding
  onClose: () => void
  // Só quando o achado foi mesmo excluído (cancelar não chama).
  onDeleted?: () => void
}

export function DeleteFindingDialog({
  projectId,
  finding,
  onClose,
  onDeleted,
}: DeleteFindingDialogProps) {
  const remove = useDeleteFinding(projectId)

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !remove.isPending) onClose()
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Excluir de vez?</AlertDialogTitle>
          <AlertDialogDescription>
            “{finding.title}” será excluído, junto com o histórico e as
            evidências dele. Não dá para desfazer. Para só tirar o achado das
            listas, guardando o registro, arquive.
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
            onClick={() =>
              remove.mutate(finding.id, {
                onSuccess: () => {
                  onDeleted?.()
                  onClose()
                },
              })
            }
          >
            {remove.isPending ? "Excluindo…" : "Excluir de vez"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
