import { z } from "zod"

import { formatFileSize, MAX_EVIDENCE_BYTES } from "./labels"

// Confere no navegador o que dá para conferir antes do envio, com os mesmos
// limites do back. O tipo fica só com o back, que olha o conteúdo do arquivo:
// aqui daria para olhar só o nome, que é fácil de forjar.
export const evidenceFileSchema = z
  .instanceof(File)
  .refine((file) => file.size > 0, "O arquivo está vazio.")
  .refine(
    (file) => file.size <= MAX_EVIDENCE_BYTES,
    `Arquivo grande demais (limite: ${formatFileSize(MAX_EVIDENCE_BYTES)}).`,
  )

// A mensagem do primeiro problema, ou null se o arquivo pode ir.
export function checkEvidenceFile(file: File): string | null {
  const result = evidenceFileSchema.safeParse(file)

  return result.success
    ? null
    : (result.error.issues[0]?.message ?? "Arquivo inválido.")
}
