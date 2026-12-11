import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { resetCsrfToken } from "@/lib/api"

import { listUsers, updateUserRole } from "./api"

const fetchMock = vi.fn<typeof fetch>()

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })
}

const bruno = {
  id: "2",
  fullname: "Bruno Tavares",
  email: "bruno@vulncase.test",
  role: "ANALYST",
  createdAt: "2026-11-20T12:00:00.000Z",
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

describe("users api", () => {
  it("listUsers manda página, busca e papel", async () => {
    const page = {
      data: [bruno],
      meta: { page: 2, pageSize: 10, total: 11, totalPages: 2 },
    }
    fetchMock.mockResolvedValueOnce(json(page))

    await expect(
      listUsers({ page: 2, pageSize: 10, search: "bruno", role: "ANALYST" }),
    ).resolves.toEqual(page)

    const url = new URL(String(fetchMock.mock.calls[0]?.[0]))
    expect(url.pathname).toBe("/users")
    expect(Object.fromEntries(url.searchParams)).toEqual({
      page: "2",
      pageSize: "10",
      search: "bruno",
      role: "ANALYST",
    })
  })

  it("listUsers omite o que está vazio", async () => {
    fetchMock.mockResolvedValueOnce(json({ data: [], meta: {} }))

    await listUsers({ page: 1, search: "", role: undefined })

    const { searchParams } = new URL(String(fetchMock.mock.calls[0]?.[0]))
    expect([...searchParams.keys()]).toEqual(["page"])
  })

  it("updateUserRole faz PATCH na rota do papel, só com o papel", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ csrfToken: "tok" }))
      .mockResolvedValueOnce(json({ ...bruno, role: "VIEWER" }))

    await expect(updateUserRole("2", "VIEWER")).resolves.toMatchObject({
      role: "VIEWER",
    })

    const [url, init] = fetchMock.mock.calls[1] ?? []
    expect(new URL(String(url)).pathname).toBe("/users/2/role")
    expect(init?.method).toBe("PATCH")
    expect(new Headers(init?.headers).get("X-CSRF-Token")).toBe("tok")
    expect(JSON.parse(String(init?.body))).toEqual({ role: "VIEWER" })
  })

  it("updateUserRole repassa a recusa do back (próprio papel)", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ csrfToken: "tok" }))
      .mockResolvedValueOnce(
        json({ error: "Você não pode alterar o seu próprio papel" }, 409),
      )

    await expect(updateUserRole("1", "VIEWER")).rejects.toMatchObject({
      status: 409,
      message: "Você não pode alterar o seu próprio papel",
    })
  })
})
