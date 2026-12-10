import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook } from "@testing-library/react"
import type { ReactNode } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { useDeleteFinding } from "@/features/findings/use-finding-mutations"
import { resetCsrfToken } from "@/lib/api"
import { queryKeys } from "@/lib/query-keys"

import { useDeleteEvidence, useUploadEvidence } from "./use-evidence-mutations"

beforeEach(() => {
  vi.stubEnv("VITE_API_URL", "http://api.test")
  vi.stubGlobal("fetch", () =>
    Promise.resolve(
      new Response(JSON.stringify({ csrfToken: "t" }), {
        headers: { "content-type": "application/json" },
      }),
    ),
  )
  resetCsrfToken()
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

// Roda a mutação e diz se as evidências dos achados f1 e f2 ficaram velhas.
async function staleAfter<T>(
  useHook: () => { mutateAsync: (input: T) => Promise<unknown> },
  input: T,
) {
  const client = new QueryClient()
  const f1 = queryKeys.findingEvidence("p1", "f1")
  const f2 = queryKeys.findingEvidence("p1", "f2")
  client.setQueryData(f1, { data: [] })
  client.setQueryData(f2, { data: [] })

  const { result } = renderHook(useHook, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })
  await result.current.mutateAsync(input)

  return [f1, f2].map((key) => client.getQueryState(key)?.isInvalidated)
}

describe("lista de evidências no cache", () => {
  it("enviar atualiza só as evidências do próprio achado", async () => {
    await expect(
      staleAfter(
        () => useUploadEvidence("p1", "f1"),
        new File(["oi"], "nota.txt"),
      ),
    ).resolves.toEqual([true, false])
  })

  it("excluir também", async () => {
    await expect(
      staleAfter(() => useDeleteEvidence("p1", "f1"), "e1"),
    ).resolves.toEqual([true, false])
  })

  it("excluir o achado não busca de novo as evidências dele", async () => {
    await expect(
      staleAfter(() => useDeleteFinding("p1"), "f1"),
    ).resolves.toEqual([false, true])
  })
})
