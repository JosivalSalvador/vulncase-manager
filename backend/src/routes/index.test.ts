import type { Server } from "node:http"
import type { AddressInfo } from "node:net"
import express from "express"
import type { Express } from "express"
import { afterAll, beforeAll, describe, expect, it, vi } from "vitest"
import { checkReadiness } from "../lib/readiness.js"
import { notFound } from "../middlewares/notFound.js"
import { routes } from "./index.js"

// A checagem de verdade (MySQL e Redis) tem teste próprio. Aqui só importa o
// que a rota faz com o resultado.
vi.mock("../lib/readiness.js", () => ({ checkReadiness: vi.fn() }))

function listen(app: Express): Promise<Server> {
  return new Promise<Server>((resolve, reject): void => {
    const server: Server = app.listen(0, "127.0.0.1", (error?: Error): void => {
      if (error) {
        reject(error)
        return
      }
      resolve(server)
    })
  })
}

function close(server: Server): Promise<void> {
  return new Promise<void>((resolve, reject): void => {
    server.close((error?: Error): void => {
      if (error) {
        reject(error)
        return
      }
      resolve()
    })
  })
}

describe("rotas base", (): void => {
  let server: Server
  let baseUrl: string

  beforeAll(async (): Promise<void> => {
    const app: Express = express()
    app.use(routes)
    app.use(notFound)

    server = await listen(app)

    const address: string | AddressInfo | null = server.address()
    if (address === null || typeof address === "string") {
      throw new Error("Não foi possível descobrir a porta do servidor de teste")
    }
    baseUrl = `http://127.0.0.1:${address.port}`
  })

  afterAll(async (): Promise<void> => {
    await close(server)
  })

  it("GET /health responde 200 com status ok", async (): Promise<void> => {
    const response: Response = await fetch(`${baseUrl}/health`)
    const body: unknown = await response.json()

    expect(response.status).toBe(200)
    expect(body).toEqual({ status: "ok" })
  })

  it("GET /ready responde 200 quando o MySQL e o Redis respondem", async (): Promise<void> => {
    vi.mocked(checkReadiness).mockResolvedValueOnce([])

    const response: Response = await fetch(`${baseUrl}/ready`)
    const body: unknown = await response.json()

    expect(response.status).toBe(200)
    expect(body).toEqual({ status: "ready" })
  })

  it("GET /ready responde 503 sem dizer qual dependência caiu", async (): Promise<void> => {
    vi.mocked(checkReadiness).mockResolvedValueOnce(["Redis"])

    const response: Response = await fetch(`${baseUrl}/ready`)
    const body: unknown = await response.json()

    expect(response.status).toBe(503)
    expect(body).toEqual({ status: "unavailable" })
  })

  it("rota inexistente responde 404 em JSON", async (): Promise<void> => {
    const response: Response = await fetch(`${baseUrl}/nao-existe`)
    const body: unknown = await response.json()

    expect(response.status).toBe(404)
    expect(body).toEqual({ error: "Rota não encontrada" })
  })
})
