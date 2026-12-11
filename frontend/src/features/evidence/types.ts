import type { FindingPerson } from "@/features/findings/types"

export type Evidence = {
  id: string
  originalName: string
  mimeType: string
  // Em bytes.
  size: number
  createdAt: string
  uploadedBy: FindingPerson
}
