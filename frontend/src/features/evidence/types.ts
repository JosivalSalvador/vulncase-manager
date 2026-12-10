import type { FindingPerson } from "@/features/findings/types"

// Resposta do back para uma evidência. O nome do arquivo no disco não sai do
// back: o front só conhece o id.
export type Evidence = {
  id: string
  // Nome que a pessoa enviou. Serve só para exibir e para nomear o download.
  originalName: string
  // Descoberto pelo conteúdo do arquivo no upload, não pela extensão.
  mimeType: string
  // Em bytes.
  size: number
  createdAt: string
  uploadedBy: FindingPerson
}
