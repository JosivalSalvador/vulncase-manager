import { describe, expect, it } from "vitest"

import { STATUSES } from "./labels"
import { nextStatuses, noteRequired } from "./transitions"

const ALL = STATUSES.map((status) => status.value)

describe("nextStatuses", () => {
  it("nunca oferece o status em que o achado já está", () => {
    for (const status of ALL) {
      expect(nextStatuses(status)).not.toContain(status)
    }
  })

  it("só oferece status que existem", () => {
    for (const status of ALL) {
      for (const next of nextStatuses(status)) {
        expect(ALL).toContain(next)
      }
    }
  })

  it("todo status, menos Aberto, pode voltar para Aberto", () => {
    for (const status of ALL.filter((value) => value !== "OPEN")) {
      expect(nextStatuses(status)).toContain("OPEN")
    }
  })

  it("Aberto não pula direto para Corrigido nem para Verificado", () => {
    expect(nextStatuses("OPEN")).toEqual([
      "IN_PROGRESS",
      "ACCEPTED_RISK",
      "FALSE_POSITIVE",
    ])
  })

  it("só um corrigido pode ser verificado", () => {
    for (const status of ALL) {
      expect(nextStatuses(status).includes("VERIFIED")).toBe(status === "FIXED")
    }
  })

  it("Verificado, Risco aceito e Falso positivo só reabrem", () => {
    expect(nextStatuses("VERIFIED")).toEqual(["OPEN"])
    expect(nextStatuses("ACCEPTED_RISK")).toEqual(["OPEN"])
    expect(nextStatuses("FALSE_POSITIVE")).toEqual(["OPEN"])
  })
})

describe("noteRequired", () => {
  // Mesma lista, escrita à mão, do teste do back.
  const NEEDS_NOTE = [
    "OPEN→ACCEPTED_RISK",
    "OPEN→FALSE_POSITIVE",
    "IN_PROGRESS→ACCEPTED_RISK",
    "IN_PROGRESS→FALSE_POSITIVE",
    "FIXED→IN_PROGRESS",
    "FIXED→OPEN",
    "VERIFIED→OPEN",
    "ACCEPTED_RISK→OPEN",
    "FALSE_POSITIVE→OPEN",
  ]

  it("pede justificativa só ao fechar sem corrigir ou ao desfazer um fechamento", () => {
    const required = ALL.flatMap((from) =>
      nextStatuses(from)
        .filter((to) => noteRequired(from, to))
        .map((to) => `${from}→${to}`),
    )

    expect(required.sort()).toEqual([...NEEDS_NOTE].sort())
  })
})
