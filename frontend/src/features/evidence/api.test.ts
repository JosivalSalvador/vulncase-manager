import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { resetCsrfToken } from "@/lib/api"

import {
  deleteEvidence,
  evidenceDownloadUrl,
  listEvidence,
  uploadEvidence,
} from "./api"

const fetchMock = vi.fn<typeof fetch>()

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })
}

const evidence = {
  id: "e1",
  originalName: "requisicao-sqli-login.txt",
  mimeType: "text/plain",
  size: 312,
  createdAt: "2026-11-20T12:00:00.000Z",
  uploadedBy: { id: "1", fullname: "Ana Ribeiro" },
}

// Nas escritas, a primeira chamada busca o token CSRF e a segunda é a de verdade.
function mockWrite(response: Response) {
  fetchMock
    .mockResolvedValueOnce(json({ csrfToken: "tok" }))
    .mockResolvedValueOnce(response)
}

function writeCall() {
  const [url, init] = fetchMock.mock.calls[1] ?? []
  const headers = new Headers(init?.headers)

  return {
    path: new URL(String(url)).pathname,
    method: init?.method,
    csrf: headers.get("X-CSRF-Token"),
    contentType: headers.get("Content-Type"),
    body: init?.body,
  }
}

beforeEach(() => {
  vi.stubEnv("VITE_API_URL", "http://api.test")
  vi.stubGlobal("fetch", fetchMock)
  resetCsrfToken()
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe("evidence api", () => {
  it("listEvidence usa o projeto e o achado na URL, sem paginação", async () => {
    fetchMock.mockResolvedValueOnce(json({ data: [evidence] }))

    await expect(listEvidence("p1", "f1")).resolves.toEqual({
      data: [evidence],
    })

    const url = new URL(String(fetchMock.mock.calls[0]?.[0]))
    expect(url.pathname).toBe("/projects/p1/findings/f1/evidence")
    expect([...url.searchParams.keys()]).toEqual([])
  })

  it("uploadEvidence manda só o arquivo, no campo file, com CSRF", async () => {
    mockWrite(json(evidence, 201))
    const file = new File(["GET /admin HTTP/1.1"], "requisicao.txt", {
      type: "text/plain",
    })

    await expect(uploadEvidence("p1", "f1", file)).resolves.toEqual(evidence)

    const call = writeCall()
    expect(call).toMatchObject({
      path: "/projects/p1/findings/f1/evidence",
      method: "POST",
      csrf: "tok",
      // Quem põe o Content-Type (com o boundary) é o navegador.
      contentType: null,
    })
    expect(call.body).toBeInstanceOf(FormData)

    const form = call.body as FormData
    expect([...form.keys()]).toEqual(["file"])
    expect((form.get("file") as File).name).toBe("requisicao.txt")
  })

  it("uploadEvidence repassa o erro do back (tipo não permitido)", async () => {
    mockWrite(
      json(
        {
          error:
            "Tipo de arquivo não permitido. Use PNG, JPG, WEBP, GIF, PDF ou texto puro",
        },
        415,
      ),
    )

    await expect(
      uploadEvidence("p1", "f1", new File(["x"], "a.exe")),
    ).rejects.toMatchObject({ status: 415 })
  })

  it("deleteEvidence faz DELETE e aceita o 204", async () => {
    mockWrite(new Response(null, { status: 204 }))

    await expect(deleteEvidence("p1", "f1", "e1")).resolves.toBeUndefined()
    expect(writeCall()).toMatchObject({
      path: "/projects/p1/findings/f1/evidence/e1",
      method: "DELETE",
      csrf: "tok",
    })
  })

  it("evidenceDownloadUrl monta o link completo, sem chamar a API", () => {
    expect(evidenceDownloadUrl("p1", "f1", "e1")).toBe(
      "http://api.test/projects/p1/findings/f1/evidence/e1/download",
    )
    expect(fetchMock).not.toHaveBeenCalled()
  })
})
