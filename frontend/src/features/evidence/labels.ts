// Limites do back: o formulário de envio (16C) também usa.
export const MAX_EVIDENCE_PER_FINDING = 10
export const MAX_EVIDENCE_BYTES = 5 * 1024 * 1024

// Nome curto de cada tipo que o back aceita. O tipo vem do conteúdo do arquivo,
// conferido no upload, e não da extensão do nome.
const TYPE_LABELS: Partial<Record<string, string>> = {
  "image/png": "PNG",
  "image/jpeg": "JPG",
  "image/webp": "WEBP",
  "image/gif": "GIF",
  "application/pdf": "PDF",
  "text/plain": "Texto",
}

export function evidenceTypeLabel(mimeType: string): string {
  return TYPE_LABELS[mimeType] ?? mimeType
}

const sizeFormat = new Intl.NumberFormat("pt-BR", { maximumFractionDigits: 1 })

// Em B, KB ou MB, na base 1024, a mesma do limite de 5 MB do back.
export function formatFileSize(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`
  if (bytes < 1024 * 1024) return `${sizeFormat.format(bytes / 1024)} KB`
  return `${sizeFormat.format(bytes / (1024 * 1024))} MB`
}
