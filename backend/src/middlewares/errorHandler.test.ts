import type { NextFunction, Request, Response } from "express"
import multer from "multer"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"
import { z } from "zod"

import { AppError } from "../utils/AppError.js"
import { errorHandler } from "./errorHandler.js"

interface FakeResponse {
  headersSent: boolean
  status: ReturnType<typeof vi.fn>
  json: ReturnType<typeof vi.fn>
}

function fakeResponse(headersSent = false): FakeResponse {
  const res: FakeResponse = {
    headersSent,
    status: vi.fn(),
    json: vi.fn(),
  }
  res.status.mockReturnValue(res)
  return res
}

// Roda o errorHandler com um erro e devolve o que ele respondeu.
function handle(
  err: unknown,
  res: FakeResponse = fakeResponse(),
  next: NextFunction = vi.fn(),
): FakeResponse {
  errorHandler(err, {} as Request, res as unknown as Response, next)
  return res
}

function errorWith(props: Record<string, string>): Error {
  return Object.assign(new Error("falha"), props)
}

let consoleError: ReturnType<typeof vi.spyOn>

beforeEach((): void => {
  // O 500 escreve o erro no log do servidor; aqui isso só poluiria a saída.
  consoleError = vi.spyOn(console, "error").mockImplementation((): void => {})
})

afterEach((): void => {
  consoleError.mockRestore()
})

describe("errorHandler", (): void => {
  it("repassa o erro quando a resposta já começou a ser enviada", (): void => {
    const next = vi.fn()
    const err = new Error("tarde demais")

    const res = handle(err, fakeResponse(true), next)

    expect(next).toHaveBeenCalledWith(err)
    expect(res.status).not.toHaveBeenCalled()
  })

  it("usa o status e a mensagem do AppError", (): void => {
    const res = handle(new AppError(409, "Conflito"))

    expect(res.status).toHaveBeenCalledWith(409)
    expect(res.json).toHaveBeenCalledWith({ error: "Conflito" })
  })

  it("inclui os detalhes do AppError quando existem", (): void => {
    const details = [{ field: "email", message: "já cadastrado" }]

    const res = handle(new AppError(409, "Conflito", details))

    expect(res.json).toHaveBeenCalledWith({ error: "Conflito", details })
  })

  it("devolve campo e mensagem do zod, sem o valor enviado", (): void => {
    const parsed = z.object({ age: z.string() }).safeParse({ age: 12345 })
    if (parsed.success) {
      throw new Error("o parse deveria falhar")
    }

    const res = handle(parsed.error)

    expect(res.status).toHaveBeenCalledWith(400)
    const body = res.json.mock.calls[0]?.[0] as {
      error: string
      details: { field: string; message: string }[]
    }
    expect(body.error).toBe("Dados inválidos")
    expect(body.details).toHaveLength(1)
    expect(body.details[0]?.field).toBe("age")
    expect(JSON.stringify(body)).not.toContain("12345")
  })

  it("responde 403 ao token CSRF inválido", (): void => {
    const res = handle(errorWith({ code: "EBADCSRFTOKEN" }))

    expect(res.status).toHaveBeenCalledWith(403)
    expect(res.json).toHaveBeenCalledWith({
      error: "Token CSRF inválido ou ausente",
    })
  })

  it("responde 413 quando o arquivo passa do limite do multer", (): void => {
    const res = handle(new multer.MulterError("LIMIT_FILE_SIZE"))

    expect(res.status).toHaveBeenCalledWith(413)
  })

  it("responde 400 aos outros erros do multer", (): void => {
    const res = handle(new multer.MulterError("LIMIT_UNEXPECTED_FILE"))

    expect(res.status).toHaveBeenCalledWith(400)
  })

  it("responde 404 quando o arquivo sumiu do disco (ENOENT)", (): void => {
    const res = handle(errorWith({ code: "ENOENT" }))

    expect(res.status).toHaveBeenCalledWith(404)
    expect(res.json).toHaveBeenCalledWith({ error: "Arquivo não encontrado" })
  })

  it("responde 404 quando o Prisma não acha o registro (P2025)", (): void => {
    const res = handle(errorWith({ code: "P2025" }))

    expect(res.status).toHaveBeenCalledWith(404)
    expect(res.json).toHaveBeenCalledWith({ error: "Registro não encontrado" })
  })

  it("responde 400 a um JSON malformado", (): void => {
    const res = handle(errorWith({ type: "entity.parse.failed" }))

    expect(res.status).toHaveBeenCalledWith(400)
    expect(res.json).toHaveBeenCalledWith({ error: "JSON inválido" })
  })

  it("responde 413 a um corpo grande demais", (): void => {
    const res = handle(errorWith({ type: "entity.too.large" }))

    expect(res.status).toHaveBeenCalledWith(413)
  })

  it("responde 500 sem vazar o detalhe do erro, que só vai para o log", (): void => {
    const err = new Error("senha do banco: abc123")

    const res = handle(err)

    expect(res.status).toHaveBeenCalledWith(500)
    expect(res.json).toHaveBeenCalledWith({ error: "Erro interno do servidor" })
    expect(JSON.stringify(res.json.mock.calls)).not.toContain("abc123")
    expect(consoleError).toHaveBeenCalledWith(err)
  })

  it.each([["falha em texto"], [null], [undefined], [42]])(
    "responde 500 a um erro que nem é objeto (%j)",
    (err): void => {
      const res = handle(err)

      expect(res.status).toHaveBeenCalledWith(500)
    },
  )
})
