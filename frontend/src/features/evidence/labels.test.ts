import { describe, expect, it } from "vitest"

import { evidenceTypeLabel, formatFileSize } from "./labels"

describe("formatFileSize", () => {
  it("usa B, KB e MB na base 1024, com vírgula", () => {
    expect(formatFileSize(0)).toBe("0 B")
    expect(formatFileSize(312)).toBe("312 B")
    expect(formatFileSize(1024)).toBe("1 KB")
    expect(formatFileSize(1536)).toBe("1,5 KB")
    expect(formatFileSize(1572864)).toBe("1,5 MB")
    expect(formatFileSize(5 * 1024 * 1024)).toBe("5 MB")
  })
})

describe("evidenceTypeLabel", () => {
  it("dá um nome curto para cada tipo aceito pelo back", () => {
    expect(evidenceTypeLabel("image/jpeg")).toBe("JPG")
    expect(evidenceTypeLabel("application/pdf")).toBe("PDF")
    expect(evidenceTypeLabel("text/plain")).toBe("Texto")
  })

  it("mostra o tipo como veio quando não conhece", () => {
    expect(evidenceTypeLabel("image/avif")).toBe("image/avif")
  })
})
