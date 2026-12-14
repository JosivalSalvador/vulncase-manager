import { useState } from "react"

import { FormSelect } from "@/components/form-select"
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
import { ROLE_LABELS, ROLES, type Role } from "@/features/auth/types"

import { ROLE_HINTS } from "./labels"
import type { ManagedUser } from "./types"
import { useUpdateUserRole } from "./use-user-mutations"

type ChangeRoleDialogProps = {
  user: ManagedUser
  onClose: () => void
}

export function ChangeRoleDialog({ user, onClose }: ChangeRoleDialogProps) {
  const update = useUpdateUserRole()
  const [role, setRole] = useState<Role>(user.role)
  const unchanged = role === user.role

  return (
    <AlertDialog
      open
      onOpenChange={(open) => {
        if (!open && !update.isPending) onClose()
      }}
    >
      <AlertDialogContent>
        <AlertDialogHeader>
          <AlertDialogTitle>Mudar o papel de {user.fullname}?</AlertDialogTitle>
          <AlertDialogDescription>
            Papel atual: {ROLE_LABELS[user.role]}. A mudança vale a partir da
            próxima ação da pessoa no sistema, sem ela precisar sair e entrar de
            novo.
          </AlertDialogDescription>
        </AlertDialogHeader>

        <div className="space-y-2">
          <FormSelect
            label="Novo papel"
            value={role}
            disabled={update.isPending}
            onChange={(event) => setRole(event.target.value as Role)}
          >
            {ROLES.map((option) => (
              <option key={option} value={option}>
                {ROLE_LABELS[option]}
              </option>
            ))}
          </FormSelect>
          <p className="text-sm text-muted-foreground">{ROLE_HINTS[role]}</p>
        </div>

        {update.error && (
          <p role="alert" className="text-sm text-destructive">
            {update.error.message}
          </p>
        )}

        <AlertDialogFooter>
          <AlertDialogCancel disabled={update.isPending}>
            Cancelar
          </AlertDialogCancel>
          <Button
            disabled={unchanged || update.isPending}
            onClick={() =>
              update.mutate({ id: user.id, role }, { onSuccess: onClose })
            }
          >
            {update.isPending ? "Salvando…" : "Salvar papel"}
          </Button>
        </AlertDialogFooter>
      </AlertDialogContent>
    </AlertDialog>
  )
}
