import { useState } from "react"

import { FormSelect } from "@/components/form-select"
import { FormTextarea } from "@/components/form-textarea"
import { Button } from "@/components/ui/button"

import { STATUSES, type FindingStatus } from "./labels"
import { nextStatuses, noteRequired } from "./transitions"
import type { Finding } from "./types"
import { useChangeFindingStatus } from "./use-finding-mutations"

type FindingStatusControlProps = {
  projectId: string
  finding: Pick<Finding, "id" | "status">
}

function labelOf(status: FindingStatus): string {
  return STATUSES.find((item) => item.value === status)?.label ?? status
}

// Mesmos limites do back (changeStatusSchema).
const NOTE_MIN = 5
const NOTE_MAX = 1000

export function FindingStatusControl({
  projectId,
  finding,
}: FindingStatusControlProps) {
  const change = useChangeFindingStatus(projectId)
  const [chosen, setChosen] = useState<FindingStatus | "">("")
  const [note, setNote] = useState("")
  const [noteError, setNoteError] = useState<string | null>(null)

  const options = nextStatuses(finding.status)
  // Se o status mudou por baixo (409), a escolha pode não valer mais.
  const selected = chosen !== "" && options.includes(chosen) ? chosen : ""
  const required = selected !== "" && noteRequired(finding.status, selected)

  function submit() {
    if (selected === "") return

    const trimmed = note.trim()
    if (required && trimmed === "") {
      setNoteError("Explique o motivo desta mudança.")
      return
    }
    if (trimmed !== "" && trimmed.length < NOTE_MIN) {
      setNoteError(`Escreva pelo menos ${NOTE_MIN} caracteres.`)
      return
    }
    setNoteError(null)

    change.mutate(
      { id: finding.id, status: selected, note: trimmed || undefined },
      {
        onSuccess: () => {
          setChosen("")
          setNote("")
        },
      },
    )
  }

  return (
    <section className="space-y-3 rounded-xl border bg-card p-4">
      <h2 className="font-medium">Mudar o status</h2>

      <div className="flex flex-wrap items-end gap-3">
        <div className="w-full max-w-xs">
          <FormSelect
            label="Novo status"
            value={selected}
            disabled={change.isPending}
            onChange={(event) => {
              change.reset()
              setNoteError(null)
              setChosen(
                options.find((status) => status === event.target.value) ?? "",
              )
            }}
          >
            <option value="">Escolha…</option>
            {options.map((status) => (
              <option key={status} value={status}>
                {labelOf(status)}
              </option>
            ))}
          </FormSelect>
        </div>

        <Button disabled={selected === "" || change.isPending} onClick={submit}>
          {change.isPending ? "Mudando…" : "Mudar status"}
        </Button>
      </div>

      {selected !== "" && (
        <div className="space-y-1">
          <FormTextarea
            label={required ? "Justificativa" : "Justificativa (opcional)"}
            rows={3}
            maxLength={NOTE_MAX}
            value={note}
            disabled={change.isPending}
            required={required}
            error={noteError ?? undefined}
            onChange={(event) => {
              setNote(event.target.value)
              setNoteError(null)
            }}
          />
          {required && (
            <p className="text-xs text-muted-foreground">
              Obrigatória ao aceitar o risco, marcar falso positivo ou reabrir
              um achado fechado. Fica registrada no histórico.
            </p>
          )}
        </div>
      )}

      {change.error && (
        <p role="alert" className="text-sm text-destructive">
          {change.error.message}
        </p>
      )}
    </section>
  )
}
