import { api } from "@/lib/api"
import type { Paginated } from "@/lib/pagination"

import type { FindingStatus, Severity } from "./labels"
import type {
  CreatedFinding,
  Finding,
  FindingHistoryEntry,
  FindingBody,
  PossibleDuplicate,
} from "./types"

export type ListFindingsParams = {
  page?: number
  pageSize?: number
  severity?: Severity
  // Um ou mais status (o back recebe separados por vírgula).
  status?: readonly FindingStatus[]
  // Ex.: "A01:2021".
  owaspCategory?: string
  assigneeId?: string
  assetId?: string
  // Busca no título.
  search?: string
  // true: só os abertos com o prazo vencido. false não filtra nada.
  overdue?: boolean
  // Só os abertos há mais de N dias (de 1 a 365).
  staleDays?: number
  // true: só os arquivados. Sem ele, só os ativos.
  archived?: boolean
}

// Filtros vazios são omitidos da URL pelo cliente da API. O back ordena do mais
// grave ao menos grave e, dentro da severidade, do mais novo ao mais antigo.
export function listFindings(
  projectId: string,
  params: ListFindingsParams,
  signal?: AbortSignal,
) {
  const { status, ...rest } = params

  return api<Paginated<Finding>>(`/projects/${projectId}/findings`, {
    query: { ...rest, status: status?.join(",") },
    signal,
  })
}

export function createFinding(projectId: string, body: FindingBody) {
  return api<CreatedFinding>(`/projects/${projectId}/findings`, {
    method: "POST",
    body,
  })
}

export function updateFinding(
  projectId: string,
  findingId: string,
  body: FindingBody,
) {
  return api<Finding>(`/projects/${projectId}/findings/${findingId}`, {
    method: "PATCH",
    body,
  })
}

// Arquivar tira o achado das listas e dos números, mas guarda o histórico e as
// evidências. O motivo é obrigatório e fica registrado no histórico.
export function archiveFinding(
  projectId: string,
  findingId: string,
  reason: string,
) {
  return api<Finding>(`/projects/${projectId}/findings/${findingId}/archive`, {
    method: "POST",
    body: { reason },
  })
}

// O comentário de quem restaura é opcional.
export function restoreFinding(
  projectId: string,
  findingId: string,
  note?: string,
) {
  return api<Finding>(`/projects/${projectId}/findings/${findingId}/restore`, {
    method: "POST",
    body: note ? { note } : {},
  })
}

// Excluir de vez (só ADMIN): apaga o histórico e as evidências junto.
export function deleteFinding(projectId: string, findingId: string) {
  return api(`/projects/${projectId}/findings/${findingId}`, {
    method: "DELETE",
  })
}

export type DuplicatesParams = {
  title: string
  assetId?: string
  cwe?: string
  cve?: string
}

export function listDuplicates(
  projectId: string,
  params: DuplicatesParams,
  signal?: AbortSignal,
) {
  return api<{ data: PossibleDuplicate[] }>(
    `/projects/${projectId}/findings/duplicates`,
    { query: params, signal },
  )
}

export function fetchFinding(
  projectId: string,
  findingId: string,
  signal?: AbortSignal,
) {
  return api<Finding>(`/projects/${projectId}/findings/${findingId}`, {
    signal,
  })
}

// O status tem rota própria: é ela que confere se a transição é permitida (se
// não for, 409) e grava o histórico.
// A justificativa só vai quando existe: em algumas mudanças o back a exige,
// nas outras ela é opcional.
export function changeFindingStatus(
  projectId: string,
  findingId: string,
  status: FindingStatus,
  note?: string,
) {
  return api<Finding>(`/projects/${projectId}/findings/${findingId}/status`, {
    method: "PATCH",
    body: note ? { status, note } : { status },
  })
}

export type ListHistoryParams = { page?: number; pageSize?: number }

// Do mais antigo ao mais novo. A primeira linha é a criação do achado.
export function listFindingHistory(
  projectId: string,
  findingId: string,
  params: ListHistoryParams,
  signal?: AbortSignal,
) {
  return api<Paginated<FindingHistoryEntry>>(
    `/projects/${projectId}/findings/${findingId}/history`,
    { query: params, signal },
  )
}
