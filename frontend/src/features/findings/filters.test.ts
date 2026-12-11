import { describe, expect, it } from "vitest"

import {
  findingsHref,
  parseOwasp,
  parseSeverity,
  parseStale,
  parseStatus,
  parseStatusList,
  PENDING_STATUSES,
} from "./filters"

describe("filtros da URL", () => {
  it("aceita os valores que a tela oferece", () => {
    expect(parseSeverity("CRITICAL")).toBe("CRITICAL")
    expect(parseStatus("FALSE_POSITIVE")).toBe("FALSE_POSITIVE")
    expect(parseStale("30")).toBe(30)
  })

  it("trata o que não existe como sem filtro", () => {
    expect(parseSeverity("XYZ")).toBeUndefined()
    expect(parseSeverity(null)).toBeUndefined()
    expect(parseStatus("abc")).toBeUndefined()
    expect(parseStatus(null)).toBeUndefined()
    expect(parseStale("5")).toBeUndefined()
    expect(parseStale("abc")).toBeUndefined()
    expect(parseStale(null)).toBeUndefined()
  })
})

describe("vários status e links do painel", () => {
  it("lê uma lista de status na ordem da tela, sem repetir", () => {
    expect(parseStatusList("IN_PROGRESS,OPEN")).toEqual(["OPEN", "IN_PROGRESS"])
    expect(parseStatusList("FIXED,FIXED")).toEqual(["FIXED"])
    expect(parseStatusList("OPEN,ABC")).toBeUndefined()
    expect(parseStatusList("")).toBeUndefined()
    expect(parseStatusList(null)).toBeUndefined()
  })

  it("aceita só códigos OWASP no formato do catálogo", () => {
    expect(parseOwasp("a01:2021")).toBe("A01:2021")
    expect(parseOwasp("A1")).toBeUndefined()
    expect(parseOwasp(null)).toBeUndefined()
  })

  it("monta o link da lista filtrada com os mesmos nomes da URL", () => {
    expect(findingsHref("p1")).toBe("/projects/p1/findings")
    expect(
      findingsHref("p1", {
        severity: "CRITICAL",
        status: PENDING_STATUSES,
        overdue: true,
        staleDays: 30,
        owasp: "A03:2021",
      }),
    ).toBe(
      "/projects/p1/findings?severity=CRITICAL&status=OPEN%2CIN_PROGRESS&overdue=true&stale=30&owasp=A03%3A2021",
    )
  })
})
