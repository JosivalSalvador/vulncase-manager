import {
  SEVERITIES,
  STATUSES,
  type FindingStatus,
  type Severity,
} from "./labels"

// "Parados há mais de N dias": os valores que a tela oferece. O back aceita de 1
// a 365, e o painel do projeto usa 30.
export const STALE_OPTIONS = [
  { value: 7, label: "Mais de 7 dias" },
  { value: 30, label: "Mais de 30 dias" },
  { value: 60, label: "Mais de 60 dias" },
  { value: 90, label: "Mais de 90 dias" },
] as const

// Valor inválido na URL (?severity=abc) vira "sem filtro".
export function parseSeverity(value: string | null): Severity | undefined {
  return SEVERITIES.find((item) => item.value === value)?.value
}

export function parseStatus(value: string | null): FindingStatus | undefined {
  return STATUSES.find((item) => item.value === value)?.value
}

export function parseStale(value: string | null): number | undefined {
  return STALE_OPTIONS.find((item) => String(item.value) === value)?.value
}

// Grupos de status usados pelo painel. Espelham o back: "pendente" é o
// OPEN_STATUSES de findings.transitions.ts (FIXED já foi corrigido e só aguarda
// verificação). "Encerrado" junta os três finais, que não são a mesma coisa:
// só o VERIFIED foi corrigido de fato.
export const PENDING_STATUSES: readonly FindingStatus[] = [
  "OPEN",
  "IN_PROGRESS",
]
export const CLOSED_STATUSES: readonly FindingStatus[] = [
  "VERIFIED",
  "ACCEPTED_RISK",
  "FALSE_POSITIVE",
]

export const STATUS_GROUPS = [
  {
    value: PENDING_STATUSES.join(","),
    label: "Pendentes (aberto ou em correção)",
  },
  {
    value: CLOSED_STATUSES.join(","),
    label: "Encerrados (verificado, risco aceito ou falso positivo)",
  },
] as const

// "OPEN,IN_PROGRESS" -> ["OPEN", "IN_PROGRESS"], na ordem da tela e sem
// repetição. Qualquer valor desconhecido invalida o filtro inteiro.
export function parseStatusList(
  value: string | null,
): FindingStatus[] | undefined {
  if (!value) return undefined

  const parts = new Set(value.split(","))
  const known = STATUSES.filter((item) => parts.has(item.value)).map(
    (item) => item.value,
  )

  return known.length === parts.size ? known : undefined
}

// Ex.: "A01:2021". O back confere se o código existe no catálogo.
export function parseOwasp(value: string | null): string | undefined {
  const code = value?.trim().toUpperCase()

  return code && /^A\d{2}:\d{4}$/.test(code) ? code : undefined
}

export type FindingLinkFilters = {
  status?: readonly FindingStatus[]
  severity?: Severity
  overdue?: boolean
  staleDays?: number
  owasp?: string
}

// Link para a lista de achados de um projeto já filtrada. Usa os mesmos
// parâmetros que a página de achados lê da URL.
export function findingsHref(
  projectId: string,
  filters: FindingLinkFilters = {},
): string {
  const params = new URLSearchParams()

  if (filters.severity) params.set("severity", filters.severity)
  if (filters.status?.length) params.set("status", filters.status.join(","))
  if (filters.overdue) params.set("overdue", "true")
  if (filters.staleDays) params.set("stale", String(filters.staleDays))
  if (filters.owasp) params.set("owasp", filters.owasp)

  const query = params.toString()

  return `/projects/${projectId}/findings${query ? `?${query}` : ""}`
}
