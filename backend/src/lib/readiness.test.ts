import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { checkReadiness, type Dependency } from "./readiness.js"

const up: Dependency = { name: "MySQL", check: () => Promise.resolve("ok") }
const down: Dependency = {
  name: "Redis",
  check: () => Promise.reject(new Error("conexão recusada")),
}
// Nunca responde, como um banco travado.
const hanging: Dependency = {
  name: "MySQL",
  check: () => new Promise<never>(() => undefined),
}

describe("checkReadiness", (): void => {
  beforeEach((): void => {
    // Cada falha escreve uma linha no log; aqui isso só atrapalharia a saída.
    vi.spyOn(console, "error").mockImplementation((): void => undefined)
  })

  afterEach((): void => {
    vi.restoreAllMocks()
  })

  it("devolve lista vazia quando todas as dependências respondem", async (): Promise<void> => {
    expect(await checkReadiness([up, { ...up, name: "Redis" }])).toEqual([])
  })

  it("devolve o nome de quem falhou", async (): Promise<void> => {
    expect(await checkReadiness([up, down])).toEqual(["Redis"])
  })

  it("devolve todos os nomes quando tudo falha", async (): Promise<void> => {
    expect(await checkReadiness([{ ...down, name: "MySQL" }, down])).toEqual([
      "MySQL",
      "Redis",
    ])
  })

  it("não espera para sempre por uma dependência travada", async (): Promise<void> => {
    expect(
      await checkReadiness([hanging, { ...up, name: "Redis" }], 20),
    ).toEqual(["MySQL"])
  })

  it("registra no log o motivo da falha, não a resposta da rota", async (): Promise<void> => {
    await checkReadiness([down])

    expect(console.error).toHaveBeenCalledWith(
      "Redis não respondeu ao /ready: conexão recusada",
    )
  })
})
