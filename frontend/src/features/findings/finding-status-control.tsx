import { useState } from "react"

import { FormSelect } from "@/components/form-select"
import { Button } from "@/components/ui/button"

import { STATUSES, type FindingStatus } from "./labels"
import { nextStatuses } from "./transitions"
import type { Finding } from "./types"
import { useChangeFindingStatus } from "./use-finding-mutations"

type FindingStatusControlProps = {
  projectId: string
  finding: Pick<Finding, "id" | "status">
}

function labelOf(status: FindingStatus): string {
  return STATUSES.find((item) => item.value === status)?.label ?? status
}

export function FindingStatusControl({
  projectId,
  finding,
}: FindingStatusControlProps) {
  const change = useChangeFindingStatus(projectId)
  const [chosen, setChosen] = useState<FindingStatus | "">("")

  const options = nextStatuses(finding.status)
  // Se o status mudou por baixo (409), a escolha pode não valer mais.
  const selected = chosen !== "" && options.includes(chosen) ? chosen : ""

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

        <Button
          disabled={selected === "" || change.isPending}
          onClick={() => {
            if (selected === "") return

            change.mutate(
              { id: finding.id, status: selected },
              { onSuccess: () => setChosen("") },
            )
          }}
        >
          {change.isPending ? "Mudando…" : "Mudar status"}
        </Button>
      </div>

      {change.error && (
        <p role="alert" className="text-sm text-destructive">
          {change.error.message}
        </p>
      )}
    </section>
  )
}
