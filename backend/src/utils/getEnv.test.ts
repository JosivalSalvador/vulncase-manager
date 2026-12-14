import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { parseTrustProxy } from "./getEnv.js"

describe("parseTrustProxy", (): void => {
  it("aceita números inteiros", (): void => {
    expect(parseTrustProxy("0")).toBe(0)
    expect(parseTrustProxy("1")).toBe(1)
    expect(parseTrustProxy(" 2 ")).toBe(2)
  })

  it.each(["true", "false", "-1", "1.5", "um", "", "1,2"])(
    "recusa %j: só um número inteiro vale",
    (input: string): void => {
      expect(() => parseTrustProxy(input)).toThrow("número inteiro")
    },
  )
})

// O getEnv valida o process.env na hora em que é importado, então cada caso
// reimporta o módulo. Se algo estiver errado, o envalid imprime o motivo e
// chama process.exit(1): aqui o exit vira uma exceção para o teste poder ver.
describe("validação do ambiente", (): void => {
  let consoleError: ReturnType<typeof vi.spyOn>

  beforeEach((): void => {
    vi.resetModules()
    // Uma base válida: cada caso estraga só a variável que quer testar.
    vi.stubEnv("DATABASE_URL", "mysql://x:x@localhost:3306/x")
    vi.stubEnv("SESSION_SECRET", "a".repeat(32))
    vi.stubEnv("CSRF_SECRET", "b".repeat(32))
    vi.stubEnv("APP_TIMEZONE", "America/Manaus")
    vi.stubEnv("TRUST_PROXY", "0")
    vi.spyOn(process, "exit").mockImplementation((): never => {
      throw new Error("process.exit chamado")
    })
    consoleError = vi.spyOn(console, "error").mockImplementation((): void => {})
  })

  afterEach((): void => {
    vi.unstubAllEnvs()
    vi.restoreAllMocks()
  })

  async function loadEnv(): Promise<(typeof import("./getEnv.js"))["env"]> {
    return (await import("./getEnv.js")).env
  }

  function printed(): string {
    return consoleError.mock.calls.flat().join("\n")
  }

  it("aceita uma configuração válida", async (): Promise<void> => {
    const env = await loadEnv()

    expect(env.APP_TIMEZONE).toBe("America/Manaus")
    expect(env.TRUST_PROXY).toBe(0)
    expect(process.exit).not.toHaveBeenCalled()
  })

  it("aceita outro fuso IANA válido", async (): Promise<void> => {
    vi.stubEnv("APP_TIMEZONE", "Europe/Lisbon")

    const env = await loadEnv()

    expect(env.APP_TIMEZONE).toBe("Europe/Lisbon")
  })

  it("recusa um fuso que não existe", async (): Promise<void> => {
    vi.stubEnv("APP_TIMEZONE", "Marte/Olimpo")

    await expect(loadEnv()).rejects.toThrow("process.exit")

    expect(printed()).toContain("APP_TIMEZONE")
    expect(printed()).toContain("fuso IANA válido")
  })

  it.each(["SESSION_SECRET", "CSRF_SECRET"])(
    "recusa %s com menos de 32 caracteres",
    async (name: string): Promise<void> => {
      vi.stubEnv(name, "curto")

      await expect(loadEnv()).rejects.toThrow("process.exit")

      expect(printed()).toContain(name)
      expect(printed()).toContain("32 caracteres")
    },
  )

  it("recusa TRUST_PROXY=true", async (): Promise<void> => {
    vi.stubEnv("TRUST_PROXY", "true")

    await expect(loadEnv()).rejects.toThrow("process.exit")

    expect(printed()).toContain("TRUST_PROXY")
    expect(printed()).toContain("número inteiro")
  })
})
