import { api, apiUrl } from "@/lib/api"

import type { Evidence } from "./types"

function evidencePath(projectId: string, findingId: string) {
  return `/projects/${projectId}/findings/${findingId}/evidence`
}

// Da mais antiga à mais nova. Não tem paginação: o back aceita no máximo 10
// evidências por achado.
export function listEvidence(
  projectId: string,
  findingId: string,
  signal?: AbortSignal,
) {
  return api<{ data: Evidence[] }>(evidencePath(projectId, findingId), {
    signal,
  })
}

// Um arquivo por envio, no campo "file": o back recusa qualquer outro campo. O
// cliente da API não define o Content-Type do FormData, e o navegador monta o
// multipart com o boundary sozinho.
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

// Para um link comum: no GET o navegador manda o cookie de sessão sozinho, e o
// back devolve o arquivo sempre como anexo, nunca aberto na página.
export function evidenceDownloadUrl(
  projectId: string,
  findingId: string,
  evidenceId: string,
) {
  return apiUrl(`${evidencePath(projectId, findingId)}/${evidenceId}/download`)
}
