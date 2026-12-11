import { describe, expect, it } from "vitest"

import { MAX_EVIDENCE_BYTES } from "./labels"
import { checkEvidenceFile } from "./schema"

// Um arquivo pequeno que diz ter o tamanho pedido, sem alocar 5 MB no teste.
function fileOfSize(size: number) {
  const file = new File(["x"], "print.png", { type: "image/png" })
  Object.defineProperty(file, "size", { value: size })
  return file
}

describe("checkEvidenceFile", () => {
  it("aceita de 1 byte até exatamente 5 MB", () => {
    expect(checkEvidenceFile(fileOfSize(1))).toBeNull()
    expect(checkEvidenceFile(fileOfSize(MAX_EVIDENCE_BYTES))).toBeNull()
  })

  it("recusa o arquivo vazio", () => {
    expect(checkEvidenceFile(fileOfSize(0))).toBe("O arquivo está vazio.")
  })

  it("recusa 1 byte acima de 5 MB, com a mesma mensagem do back", () => {
    expect(checkEvidenceFile(fileOfSize(MAX_EVIDENCE_BYTES + 1))).toBe(
      "Arquivo grande demais (limite: 5 MB).",
    )
  })
})
