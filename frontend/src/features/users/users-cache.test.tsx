import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { renderHook } from "@testing-library/react"
import type { ReactNode } from "react"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { resetCsrfToken } from "@/lib/api"
import { queryKeys } from "@/lib/query-keys"

import { useUpdateUserRole } from "./use-user-mutations"

// "status" é a resposta do PATCH (a do token CSRF é sempre 200).
function stubFetch(status: number) {
  vi.stubGlobal("fetch", (input: string) =>
    Promise.resolve(
      new Response(
        JSON.stringify(
          input.endsWith("/csrf-token")
            ? { csrfToken: "t" }
            : status === 200
              ? { id: "2", role: "VIEWER" }
              : { error: "Usuário não encontrado" },
        ),
        {
          status: input.endsWith("/csrf-token") ? 200 : status,
          headers: { "content-type": "application/json" },
        },
      ),
    ),
  )
}

beforeEach(() => {
  vi.stubEnv("VITE_API_URL", "http://api.test")
  resetCsrfToken()
})

afterEach(() => {
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

// Muda o papel e diz quais listas ficaram velhas: usuários, membros de dois
// projetos e a lista de projetos (que não tem nada a ver com papel).
async function staleAfterRoleChange() {
  const client = new QueryClient()
  const keys = [
    queryKeys.userList({ page: 1 }),
    queryKeys.memberList("p1", {}),
    queryKeys.memberList("p2", {}),
    queryKeys.projectList({}),
  ]
  for (const key of keys) client.setQueryData(key, [])

  const { result } = renderHook(useUpdateUserRole, {
    wrapper: ({ children }: { children: ReactNode }) => (
      <QueryClientProvider client={client}>{children}</QueryClientProvider>
    ),
  })
  await result.current
    .mutateAsync({ id: "2", role: "VIEWER" })
    .catch(() => undefined)

  return keys.map((key) => client.getQueryState(key)?.isInvalidated)
}

describe("mudar o papel no cache", () => {
  it("atualiza os usuários e os membros de todos os projetos", async () => {
    stubFetch(200)

    await expect(staleAfterRoleChange()).resolves.toEqual([
      true,
      true,
      true,
      false,
    ])
  })

  it("no erro, atualiza só a lista de usuários", async () => {
    stubFetch(404)

    await expect(staleAfterRoleChange()).resolves.toEqual([
      true,
      false,
      false,
      false,
    ])
  })
})
