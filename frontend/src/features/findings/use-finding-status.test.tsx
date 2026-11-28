import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook } from "@testing-library/react"
import type { ReactNode } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { resetCsrfToken } from "@/lib/api"
import { queryKeys } from "@/lib/query-keys"

import { useChangeFindingStatus } from "./use-finding-mutations"

const fetchMock = vi.fn<typeof fetch>()

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })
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

// Monta o cache com consultas dos projetos p1 e p2 e diz quais ficaram velhas.
function setup() {
  const client = new QueryClient()
  const keys = {
    detail: queryKeys.findingDetail("p1", "f1"),
    history: queryKeys.findingHistory("p1", "f1", {}),
    list: queryKeys.findingList("p1", {}),
    otherList: queryKeys.findingList("p2", {}),
    projectNumbers: queryKeys.projectStats("p1"),
    overall: queryKeys.overallStats,
  }

  for (const key of Object.values(keys)) client.setQueryData(key, [])

  const { result } = renderHook(() => useChangeFindingStatus("p1"), {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })

  const stale = () =>
    Object.fromEntries(
      Object.entries(keys).map(([name, key]) => [
        name,
        client.getQueryState(key)?.isInvalidated,
      ]),
    )

  return { result, stale }
}

describe("useChangeFindingStatus", () => {
  it("depois de mudar o status, atualiza o achado, o histórico, a lista e os números do projeto", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ csrfToken: "tok" }))
      .mockResolvedValueOnce(json({ id: "f1", status: "IN_PROGRESS" }))
    const { result, stale } = setup()

    await result.current.mutateAsync({ id: "f1", status: "IN_PROGRESS" })

    expect(stale()).toEqual({
      detail: true,
      history: true,
      list: true,
      otherList: false,
      projectNumbers: true,
      overall: true,
    })
  })

  it("no 409, só busca de novo o achado, o histórico e a lista", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ csrfToken: "tok" }))
      .mockResolvedValueOnce(json({ error: "O status do achado mudou" }, 409))
    const { result, stale } = setup()

    await expect(
      result.current.mutateAsync({ id: "f1", status: "FIXED" }),
    ).rejects.toMatchObject({ status: 409 })

    expect(stale()).toEqual({
      detail: true,
      history: true,
      list: true,
      otherList: false,
      projectNumbers: false,
      overall: false,
    })
  })

  it("em outro erro, não mexe no cache", async () => {
    fetchMock
      .mockResolvedValueOnce(json({ csrfToken: "tok" }))
      .mockResolvedValueOnce(json({ error: "Sem permissão" }, 403))
    const { result, stale } = setup()

    await expect(
      result.current.mutateAsync({ id: "f1", status: "FIXED" }),
    ).rejects.toMatchObject({ status: 403 })

    expect(Object.values(stale()).every((value) => value === false)).toBe(true)
  })
})
