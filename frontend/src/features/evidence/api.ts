import { api, apiUrl } from "@/lib/api"

import type { Evidence } from "./types"

function evidencePath(projectId: string, findingId: string) {
  return `/projects/${projectId}/findings/${findingId}/evidence`
}

export function listEvidence(
  projectId: string,
  findingId: string,
  signal?: AbortSignal,
) {
  return api<{ data: Evidence[] }>(evidencePath(projectId, findingId), {
    signal,
  })
}

// O back espera um único arquivo no campo "file" (multipart).
export function uploadEvidence(
  projectId: string,
  findingId: string,
  file: File,
) {
  const form = new FormData()
  form.append("file", file)

  return api<Evidence>(evidencePath(projectId, findingId), {
    method: "POST",
    body: form,
  })
}

export function deleteEvidence(
  projectId: string,
  findingId: string,
  evidenceId: string,
) {
  return api(`${evidencePath(projectId, findingId)}/${evidenceId}`, {
    method: "DELETE",
  })
}

// Link direto: o navegador manda o cookie da sessão e o back responde sempre
// como anexo, então o arquivo nunca abre dentro da aplicação.
export function evidenceDownloadUrl(
  projectId: string,
  findingId: string,
  evidenceId: string,
) {
  return apiUrl(`${evidencePath(projectId, findingId)}/${evidenceId}/download`)
}
