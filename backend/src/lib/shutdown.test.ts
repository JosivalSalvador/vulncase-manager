import { createServer, type Server } from "node:http"
import type { AddressInfo } from "node:net"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { createShutdown, type Closer } from "./shutdown.js"

// Servidor de teste. A rota /lenta só responde quando "release" é chamada,
// como uma requisição demorada em andamento.
interface Fixture {
  server: Server
  url: string
  release: () => void
}

function start(): Promise<Fixture> {
  let release: () => void = (): void => undefined
  const gate: Promise<void> = new Promise<void>((resolve): void => {
    release = resolve
  })

  const server: Server = createServer((req, res): void => {
    if (req.url === "/lenta") {
      void gate.then((): void => {
        res.end("terminou")
      })
      return
    }
    res.end("ok")
  })

  return new Promise<Fixture>((resolve): void => {
    server.listen(0, "127.0.0.1", (): void => {
      const { port } = server.address() as AddressInfo
      resolve({ server, url: `http://127.0.0.1:${port}`, release })
    })
  })
}

function closer(name: string, close: () => Promise<unknown>): Closer {
  return { name, close: vi.fn(close) }
}

describe("createShutdown", (): void => {
  let fixture: Fixture
  const exit = vi.fn<(code: number) => void>()

  beforeEach(async (): Promise<void> => {
    fixture = await start()
    exit.mockReset()
    vi.spyOn(console, "log").mockImplementation((): void => undefined)
    vi.spyOn(console, "error").mockImplementation((): void => undefined)
  })

  afterEach((): void => {
    // Garante que nada fica aberto entre os testes.
    fixture.release()
    fixture.server.closeAllConnections()
    fixture.server.close()
    vi.restoreAllMocks()
  })

  it("para o servidor, fecha as conexões e sai com 0", async (): Promise<void> => {
    const redis: Closer = closer("Redis", () => Promise.resolve())
    const prisma: Closer = closer("Prisma", () => Promise.resolve())
    const shutdown = createShutdown({
      server: fixture.server,
      closers: [redis, prisma],
      exit,
    })

    // Uma conexão ociosa (keep-alive) não pode segurar o desligamento.
    await fetch(`${fixture.url}/`)
    await shutdown("SIGTERM")

    expect(fixture.server.listening).toBe(false)
    expect(redis.close).toHaveBeenCalledOnce()
    expect(prisma.close).toHaveBeenCalledOnce()
    expect(exit).toHaveBeenCalledExactlyOnceWith(0)
  })

  it("espera a requisição em andamento terminar antes de fechar o resto", async (): Promise<void> => {
    const redis: Closer = closer("Redis", () => Promise.resolve())
    const shutdown = createShutdown({
      server: fixture.server,
      closers: [redis],
      exit,
    })

    const inFlight: Promise<Response> = fetch(`${fixture.url}/lenta`)
    await vi.waitFor((): void => {
      expect(fixture.server.listening).toBe(true)
    })
    // Dá tempo da requisição chegar ao servidor.
    await new Promise<void>((resolve): void => {
      setTimeout(resolve, 50)
    })

    const finished: Promise<void> = shutdown("SIGTERM")
    await new Promise<void>((resolve): void => {
      setTimeout(resolve, 50)
    })

    // Com a requisição ainda aberta, nada foi fechado nem encerrado.
    expect(redis.close).not.toHaveBeenCalled()
    expect(exit).not.toHaveBeenCalled()
    // E o servidor já não aceita conexões novas.
    await expect(fetch(`${fixture.url}/`)).rejects.toThrow()

    fixture.release()
    const response: Response = await inFlight
    expect(await response.text()).toBe("terminou")

    await finished
    expect(redis.close).toHaveBeenCalledOnce()
    expect(exit).toHaveBeenCalledExactlyOnceWith(0)
  })

  it("passado o prazo, fecha à força e sai com 1", async (): Promise<void> => {
    const redis: Closer = closer("Redis", () => Promise.resolve())
    const shutdown = createShutdown({
      server: fixture.server,
      closers: [redis],
      timeoutMs: 100,
      exit,
    })

    // Esta requisição nunca termina: ninguém chama "release".
    const stuck: Promise<Response> = fetch(`${fixture.url}/lenta`)
    stuck.catch((): void => undefined)
    await new Promise<void>((resolve): void => {
      setTimeout(resolve, 50)
    })

    await shutdown("SIGTERM")

    expect(redis.close).toHaveBeenCalledOnce()
    expect(exit).toHaveBeenCalledExactlyOnceWith(1)
  })

  it("se um fechamento falha, o outro roda mesmo assim e sai com 1", async (): Promise<void> => {
    const redis: Closer = closer("Redis", () =>
      Promise.reject(new Error("falhou")),
    )
    const prisma: Closer = closer("Prisma", () => Promise.resolve())
    const shutdown = createShutdown({
      server: fixture.server,
      closers: [redis, prisma],
      exit,
    })

    await shutdown("SIGINT")

    expect(prisma.close).toHaveBeenCalledOnce()
    expect(console.error).toHaveBeenCalledWith(
      "Erro ao fechar Redis:",
      expect.any(Error),
    )
    expect(exit).toHaveBeenCalledExactlyOnceWith(1)
  })

  it("ignora sinais repetidos", async (): Promise<void> => {
    const redis: Closer = closer("Redis", () => Promise.resolve())
    const shutdown = createShutdown({
      server: fixture.server,
      closers: [redis],
      exit,
    })

    await Promise.all([shutdown("SIGTERM"), shutdown("SIGINT")])

    expect(redis.close).toHaveBeenCalledOnce()
    expect(exit).toHaveBeenCalledOnce()
  })
})
