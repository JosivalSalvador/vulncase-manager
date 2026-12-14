import express from "express"
import {
  afterAll,
  afterEach,
  beforeEach,
  describe,
  expect,
  it,
  vi,
} from "vitest"

import { startServer, type TestServer } from "../test/helpers.js"
import { resetRateLimits } from "../test/rateLimitReset.js"

// Uma "API" de mentira com o limite de login de verdade e o Redis de verdade.
// Cada chamada importa os módulos de novo, com um cliente Redis novo, como se
// fosse um processo recém-iniciado.
interface FakeApi {
  baseUrl: string
  stop: () => Promise<void>
}

const running: FakeApi[] = []

async function startApi(): Promise<FakeApi> {
  vi.resetModules()
  const { redis } = await import("../lib/redis.js")
  const { loginRateLimit } = await import("./rateLimit.js")
  const { errorHandler } = await import("./errorHandler.js")

  // O app é importado antes de o Redis conectar, como no main.ts.
  await redis.connect()

  const app = express()
  app.post("/login", loginRateLimit, (_req, res): void => {
    res.status(401).json({ error: "Credenciais inválidas" })
  })
  app.use(errorHandler)

  const server: TestServer = await startServer(app)
  let stopped = false
  const api: FakeApi = {
    baseUrl: server.baseUrl,
    // Pode ser chamada mais de uma vez: o afterEach para o que sobrou.
    stop: async (): Promise<void> => {
      if (stopped) {
        return
      }
      stopped = true
      await server.close()
      await redis.close()
    },
  }
  running.push(api)

  return api
}

async function login(api: FakeApi): Promise<number> {
  const response: Response = await fetch(`${api.baseUrl}/login`, {
    method: "POST",
  })
  return response.status
}

describe("limite de tentativas no Redis", (): void => {
  beforeEach(async (): Promise<void> => {
    // Cada teste começa com os contadores zerados.
    await resetRateLimits()
    vi.spyOn(console, "error")
  })

  afterEach(async (): Promise<void> => {
    await Promise.all(running.splice(0).map((api) => api.stop()))
    vi.restoreAllMocks()
  })

  afterAll((): void => {
    vi.resetModules()
  })

  it("a contagem sobrevive ao reinício da API", async (): Promise<void> => {
    const before: FakeApi = await startApi()
    for (let attempt = 0; attempt < 10; attempt += 1) {
      expect(await login(before)).toBe(401)
    }
    await before.stop()

    // "Reiniciou": processo novo, mesmo Redis. O bloqueio continua.
    const after: FakeApi = await startApi()

    expect(await login(after)).toBe(429)
  })

  it("duas cópias da API dividem a mesma contagem", async (): Promise<void> => {
    const first: FakeApi = await startApi()
    const second: FakeApi = await startApi()

    for (let attempt = 0; attempt < 5; attempt += 1) {
      expect(await login(first)).toBe(401)
      expect(await login(second)).toBe(401)
    }

    expect(await login(first)).toBe(429)
    expect(await login(second)).toBe(429)
  })

  it("subir antes de o Redis conectar não gera erro de inicialização", async (): Promise<void> => {
    await startApi()

    expect(console.error).not.toHaveBeenCalled()
  })
})
