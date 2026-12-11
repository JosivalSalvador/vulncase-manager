// Mesmas regras do back (evidence.upload.ts e evidence.detect.ts). Conferir
// aqui só poupa um envio que seria recusado: o servidor confere o conteúdo.
export const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024

// Quantas evidências um achado aceita (MAX_EVIDENCE_PER_FINDING no back).
export const MAX_EVIDENCE_PER_FINDING = 10

export const EVIDENCE_ACCEPT =
  "image/png,image/jpeg,image/webp,image/gif,application/pdf,text/plain,.txt"

const ALLOWED_TYPES = new Set([
  "image/png",
  "image/jpeg",
  "image/webp",
  "image/gif",
  "application/pdf",
  "text/plain",
])

// Devolve a mensagem de erro, ou null se o arquivo pode ser enviado.
export function checkEvidenceFile(file: File): string | null {
  if (file.size === 0) return "O arquivo está vazio."
  if (file.size > MAX_EVIDENCE_BYTES) return "O arquivo passa de 5 MB."
  // Alguns sistemas não informam o tipo de .txt: aí o back decide pelo
  // conteúdo.
  if (file.type !== "" && !ALLOWED_TYPES.has(file.type)) {
    return "Tipo não aceito. Envie PNG, JPG, WebP, GIF, PDF ou TXT."
  }
  return null
}

export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${Math.round(bytes / 1024)} KB`
  return `${(bytes / (1024 * 1024)).toFixed(1).replace(".", ",")} MB`
}
