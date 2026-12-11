import { FormSelect } from "@/components/form-select"

import { STALE_OPTIONS, STATUS_GROUPS } from "./filters"
import {
  SEVERITIES,
  STATUSES,
  type FindingStatus,
  type Severity,
} from "./labels"

export type FilterKey =
  "severity" | "status" | "overdue" | "stale" | "archived" | "owasp"

type FindingFiltersProps = {
  severity: Severity | undefined
  // Um status ou um grupo deles (ex.: pendentes), vindos da URL.
  status: readonly FindingStatus[] | undefined
  overdue: boolean
  staleDays: number | undefined
  archived: boolean
  // Valor vazio (undefined) tira o filtro.
  onChange: (key: FilterKey, value: string | undefined) => void
}

// O valor do <select> é a lista separada por vírgula, igual à da URL.
function statusLabel(status: readonly FindingStatus[]): string {
  return status
    .map((value) => STATUSES.find((item) => item.value === value)?.label)
    .join(" ou ")
}

export function FindingFilters({
  severity,
  status,
  overdue,
  staleDays,
  archived,
  onChange,
}: FindingFiltersProps) {
  const statusValue = status?.join(",") ?? ""
  const isKnownStatus =
    statusValue === "" ||
    STATUSES.some((item) => item.value === statusValue) ||
    STATUS_GROUPS.some((group) => group.value === statusValue)

  return (
    <>
      <div className="w-44">
        <FormSelect
          label="Severidade"
          value={severity ?? ""}
          onChange={(event) =>
            onChange("severity", event.target.value || undefined)
          }
        >
          <option value="">Todas</option>
          {SEVERITIES.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </FormSelect>
      </div>
      <div className="w-52">
        <FormSelect
          label="Status"
          value={statusValue}
          onChange={(event) =>
            onChange("status", event.target.value || undefined)
          }
        >
          <option value="">Todos</option>
          <optgroup label="Grupos">
            {STATUS_GROUPS.map((group) => (
              <option key={group.value} value={group.value}>
                {group.label}
              </option>
            ))}
          </optgroup>
          <optgroup label="Status">
            {STATUSES.map((item) => (
              <option key={item.value} value={item.value}>
                {item.label}
              </option>
            ))}
          </optgroup>
          {!isKnownStatus && status && (
            <option value={statusValue}>{statusLabel(status)}</option>
          )}
        </FormSelect>
      </div>
      <div className="w-44">
        <FormSelect
          label="Parados"
          value={staleDays === undefined ? "" : String(staleDays)}
          onChange={(event) =>
            onChange("stale", event.target.value || undefined)
          }
        >
          <option value="">Qualquer tempo</option>
          {STALE_OPTIONS.map((item) => (
            <option key={item.value} value={item.value}>
              {item.label}
            </option>
          ))}
        </FormSelect>
      </div>
      <label className="flex h-8 items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-primary"
          checked={overdue}
          onChange={(event) =>
            onChange("overdue", event.target.checked ? "true" : undefined)
          }
        />
        Só vencidos
      </label>
      <label className="flex h-8 items-center gap-2 text-sm">
        <input
          type="checkbox"
          className="size-4 accent-primary"
          checked={archived}
          onChange={(event) =>
            onChange("archived", event.target.checked ? "true" : undefined)
          }
        />
        Só arquivados
      </label>
    </>
  )
}
