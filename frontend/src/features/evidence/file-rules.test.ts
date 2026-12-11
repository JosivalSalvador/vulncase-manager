import { describe, expect, it } from "vitest"

import {
  MAX_EVIDENCE_BYTES,
  checkEvidenceFile,
  formatFileSize,
} from "./file-rules"

function fileOf(size: number, type: string, name = "arquivo") {
  return new File([new Uint8Array(size)], name, { type })
}

describe("checkEvidenceFile", () => {
  it("aceita os tipos que o back aceita", () => {
    for (const type of [
      "image/png",
      "image/jpeg",
      "image/webp",
      "image/gif",
      "application/pdf",
      "text/plain",
    ]) {
      expect(checkEvidenceFile(fileOf(10, type))).toBeNull()
    }
  })

  it("deixa passar arquivo sem tipo: o back decide pelo conteúdo", () => {
    expect(checkEvidenceFile(fileOf(10, "", "log.txt"))).toBeNull()
  })

  it("recusa SVG e HTML", () => {
    expect(checkEvidenceFile(fileOf(10, "image/svg+xml"))).toMatch(
      /Tipo não aceito/,
    )
    expect(checkEvidenceFile(fileOf(10, "text/html"))).toMatch(
      /Tipo não aceito/,
    )
  })

  it("recusa arquivo vazio", () => {
    expect(checkEvidenceFile(fileOf(0, "image/png"))).toBe(
      "O arquivo está vazio.",
    )
  })

  it("aceita exatamente 5 MB e recusa 1 byte a mais", () => {
    expect(
      checkEvidenceFile(fileOf(MAX_EVIDENCE_BYTES, "image/png")),
    ).toBeNull()
    expect(checkEvidenceFile(fileOf(MAX_EVIDENCE_BYTES + 1, "image/png"))).toBe(
      "O arquivo passa de 5 MB.",
    )
  })
})

describe("formatFileSize", () => {
  it("usa B, KB ou MB conforme o tamanho", () => {
    expect(formatFileSize(512)).toBe("512 B")
    expect(formatFileSize(2048)).toBe("2 KB")
    expect(formatFileSize(1.5 * 1024 * 1024)).toBe("1,5 MB")
  })
})
