import { describe, expect, it } from "vitest"

import { cweCatalog, owaspCatalog } from "./catalog.data.js"
import { listCwe, listOwasp } from "./catalog.service.js"

describe("listOwasp", (): void => {
  it("sem edição, devolve as duas edições juntas", (): void => {
    expect(listOwasp({})).toHaveLength(20)
  })

  it.each(["2021", "2025"] as const)(
    "com a edição %s, devolve só os 10 itens dela",
    (edition): void => {
      const entries = listOwasp({ edition })

      expect(entries).toHaveLength(10)
      expect(entries.every((entry) => entry.edition === edition)).toBe(true)
    },
  )

  it("cada código termina com o ano da própria edição e não se repete", (): void => {
    for (const entry of owaspCatalog) {
      expect(entry.code).toMatch(/^A(0[1-9]|10):(2021|2025)$/)
      expect(entry.code.endsWith(entry.edition)).toBe(true)
    }
    const codes = owaspCatalog.map((entry) => entry.code)
    expect(new Set(codes).size).toBe(codes.length)
  })
})

describe("listCwe", (): void => {
  it("sem busca, devolve o catálogo inteiro", (): void => {
    expect(listCwe({})).toHaveLength(cweCatalog.length)
  })

  it("trata a busca em branco como sem busca", (): void => {
    expect(listCwe({ search: "" })).toHaveLength(cweCatalog.length)
  })

  it.each(["89", "CWE-89", "cwe-89"])(
    "acha o CWE-89 pelo código (%s)",
    (search): void => {
      const codes = listCwe({ search }).map((entry) => entry.code)

      expect(codes).toContain("CWE-89")
    },
  )

  it("acha pelo nome, sem diferenciar maiúsculas de minúsculas", (): void => {
    const codes = listCwe({ search: "SQL" }).map((entry) => entry.code)

    expect(codes).toContain("CWE-89")
    expect(codes).not.toContain("CWE-79")
  })

  it("devolve lista vazia quando nada combina", (): void => {
    expect(listCwe({ search: "isto-nao-existe-no-catalogo" })).toEqual([])
  })

  it("todo código tem o formato CWE-<número> e não se repete", (): void => {
    for (const entry of cweCatalog) {
      expect(entry.code).toMatch(/^CWE-\d+$/)
    }
    const codes = cweCatalog.map((entry) => entry.code)
    expect(new Set(codes).size).toBe(codes.length)
  })
})
