import { QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createMemoryRouter } from "react-router"
import { RouterProvider } from "react-router/dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { routes } from "@/app/routes"
import { ThemeProvider } from "@/components/theme-provider"
import { resetCsrfToken } from "@/lib/api"
import { createQueryClient } from "@/lib/query-client"

const fetchMock = vi.fn<typeof fetch>()

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })
}

const admin = {
  id: "1",
  fullname: "Admin Demo",
  email: "admin@vulncase.test",
  role: "ADMIN",
  createdAt: "2026-11-01T12:00:00.000Z",
}
const bruno = {
  id: "2",
  fullname: "Bruno Tavares",
  email: "bruno@vulncase.test",
  role: "ANALYST",
  createdAt: "2026-11-02T12:00:00.000Z",
}

type Options = {
  role?: string
  // Resposta do PATCH: por padrão, devolve o usuário com o papel novo.
  patch?: (body: { role: string }) => Response
}

function setup({ role = "ADMIN", patch }: Options = {}) {
  let users = [admin, bruno]

  fetchMock.mockImplementation((input, init) => {
    const url = new URL(input as string)
    const method = init?.method ?? "GET"

    if (url.pathname === "/auth/me") {
      return Promise.resolve(json({ ...admin, role }))
    }
    if (url.pathname === "/csrf-token") {
      return Promise.resolve(json({ csrfToken: "t" }))
    }
    if (method === "PATCH" && url.pathname === "/users/2/role") {
      const body = JSON.parse(String(init?.body)) as { role: string }
      if (patch) return Promise.resolve(patch(body))
      users = users.map((user) =>
        user.id === "2" ? { ...user, role: body.role } : user,
      )
      return Promise.resolve(json({ ...bruno, role: body.role }))
    }
    if (url.pathname === "/users") {
      const filter = url.searchParams.get("role")
      const data = filter ? users.filter((u) => u.role === filter) : users
      return Promise.resolve(
        json({
          data,
          meta: { page: 1, pageSize: 10, total: data.length, totalPages: 1 },
        }),
      )
    }
    return Promise.resolve(json({}, 404))
  })
}

function patches() {
  return fetchMock.mock.calls.filter(([, init]) => init?.method === "PATCH")
}

// Servidor com paginação de verdade (10 por página), para os casos em que a
// mudança de papel tira alguém da página atual de uma lista filtrada.
function setupPaged(initial: (typeof admin)[]) {
  let users = initial

  fetchMock.mockImplementation((input, init) => {
    const url = new URL(input as string)
    const method = init?.method ?? "GET"

    if (url.pathname === "/auth/me") return Promise.resolve(json(admin))
    if (url.pathname === "/csrf-token") {
      return Promise.resolve(json({ csrfToken: "t" }))
    }
    const match = /^\/users\/([^/]+)\/role$/.exec(url.pathname)
    if (method === "PATCH" && match) {
      const body = JSON.parse(String(init?.body)) as { role: string }
      users = users.map((user) =>
        user.id === match[1] ? { ...user, role: body.role } : user,
      )
      const saved = users.find((user) => user.id === match[1])
      return Promise.resolve(json(saved))
    }
    if (url.pathname === "/users") {
      const filter = url.searchParams.get("role")
      const page = Number(url.searchParams.get("page") ?? "1")
      const all = filter ? users.filter((u) => u.role === filter) : users
      return Promise.resolve(
        json({
          data: all.slice((page - 1) * 10, page * 10),
          meta: {
            page,
            pageSize: 10,
            total: all.length,
            totalPages: Math.ceil(all.length / 10),
          },
        }),
      )
    }
    return Promise.resolve(json({}, 404))
  })
}

function person(id: string, fullname: string, role: string) {
  return {
    id,
    fullname,
    email: `${id}@vulncase.test`,
    role,
    createdAt: "2026-11-03T12:00:00.000Z",
  }
}

let router: ReturnType<typeof createMemoryRouter>

function renderPage(entry = "/admin/users") {
  router = createMemoryRouter(routes, {
    initialEntries: [entry],
  })

  render(
    <ThemeProvider defaultTheme="light">
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>,
  )

  return userEvent.setup()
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

describe("administração de usuários", () => {
  it("lista os usuários com e-mail e papel", async () => {
    setup()
    renderPage()

    const row = (await screen.findByRole("rowheader", { name: /Bruno/ }))
      .parentElement as HTMLElement
    expect(within(row).getByText("bruno@vulncase.test")).toBeVisible()
    expect(
      within(row).getByRole("combobox", { name: "Papel de Bruno Tavares" }),
    ).toHaveValue("ANALYST")
    expect(screen.getByText("2 usuários")).toBeVisible()
  })

  it("muda o papel de outra pessoa e confirma na tela", async () => {
    setup()
    const user = renderPage()

    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Papel de Bruno Tavares" }),
      "VIEWER",
    )

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Bruno Tavares agora é Leitor.",
    )
    const [call] = patches()
    expect(JSON.parse(String(call?.[1]?.body))).toEqual({ role: "VIEWER" })
    await waitFor(() =>
      expect(
        screen.getByRole("combobox", { name: "Papel de Bruno Tavares" }),
      ).toHaveValue("VIEWER"),
    )
  })

  it("não deixa o administrador mudar o próprio papel", async () => {
    setup()
    renderPage()

    expect(
      await screen.findByRole("combobox", { name: "Papel de Admin Demo" }),
    ).toBeDisabled()
    expect(
      screen.getByText("Outro administrador precisa mudar o seu papel."),
    ).toBeVisible()
  })

  it("mostra o erro do servidor, mantém o papel salvo e deixa tentar de novo", async () => {
    let fail = true
    setup({
      patch: (body) =>
        fail
          ? json({ error: "Falha temporária" }, 500)
          : json({ ...bruno, role: body.role }),
    })
    const user = renderPage()

    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Papel de Bruno Tavares" }),
      "VIEWER",
    )

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Não foi possível mudar o papel de Bruno Tavares",
    )
    expect(
      screen.getByRole("combobox", { name: "Papel de Bruno Tavares" }),
    ).toHaveValue("ANALYST")

    fail = false
    await user.click(screen.getByRole("button", { name: "Tentar de novo" }))

    expect(await screen.findByRole("status")).toHaveTextContent(
      "Bruno Tavares agora é Leitor.",
    )
    expect(patches()).toHaveLength(2)
  })

  it("filtra pelo papel", async () => {
    setup()
    const user = renderPage()

    await screen.findByRole("rowheader", { name: /Bruno/ })
    await user.selectOptions(
      screen.getByRole("combobox", { name: "Papel" }),
      "ADMIN",
    )

    await waitFor(() =>
      expect(
        screen.queryByRole("rowheader", { name: /Bruno/ }),
      ).not.toBeInTheDocument(),
    )
    const lastUrl = new URL(
      String(
        fetchMock.mock.calls
          .map(([input]) => input)
          .filter((input) => String(input).includes("/users?"))
          .at(-1),
      ),
    )
    expect(lastUrl.searchParams.get("role")).toBe("ADMIN")
  })

  it("volta à última página válida quando a mudança de papel esvazia a página", async () => {
    const analysts = Array.from({ length: 11 }, (_, index) => {
      const n = String(index + 1).padStart(2, "0")
      return person(`a${n}`, `Analista ${n}`, "ANALYST")
    })
    setupPaged([admin, ...analysts])
    const user = renderPage("/admin/users?role=ANALYST&search=a&page=2")

    // Página 2 do filtro: só o 11º analista.
    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Papel de Analista 11" }),
      "VIEWER",
    )

    expect(
      await screen.findByRole("rowheader", { name: "Analista 01" }),
    ).toBeVisible()
    expect(screen.getAllByRole("row")).toHaveLength(11)
    expect(screen.getByText("10 usuários")).toBeVisible()
    expect(
      screen.queryByText("Nenhum usuário encontrado com esse filtro."),
    ).not.toBeInTheDocument()
    const params = new URLSearchParams(router.state.location.search)
    expect(params.get("page")).toBeNull()
    expect(params.get("role")).toBe("ANALYST")
    expect(params.get("search")).toBe("a")
    expect(screen.getByRole("combobox", { name: "Papel" })).toHaveValue(
      "ANALYST",
    )
  })

  it("volta à primeira página e mostra o vazio quando o filtro fica sem ninguém", async () => {
    setupPaged([admin, person("v1", "Leitor Único", "VIEWER")])
    // A URL aponta para uma página que não existe: a tela corrige para a 1.
    const user = renderPage("/admin/users?role=VIEWER&page=2")

    await user.selectOptions(
      await screen.findByRole("combobox", { name: "Papel de Leitor Único" }),
      "ANALYST",
    )

    expect(
      await screen.findByText("Nenhum usuário encontrado com esse filtro."),
    ).toBeVisible()
    const params = new URLSearchParams(router.state.location.search)
    expect(params.get("page")).toBeNull()
    expect(params.get("role")).toBe("VIEWER")
  })

  it("quem não é ADMIN não vê a tela nem chama a API de usuários", async () => {
    setup({ role: "ANALYST" })
    renderPage()

    expect(
      await screen.findByRole("heading", { name: "Sem permissão" }),
    ).toBeVisible()
    expect(
      fetchMock.mock.calls.some(([input]) =>
        new URL(String(input)).pathname.startsWith("/users"),
      ),
    ).toBe(false)
  })
})
