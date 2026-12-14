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

// Quem está logado é o ADMIN "9".
const admin = {
  id: "9",
  email: "admin@vulncase.test",
  fullname: "Admin Demo",
  role: "ADMIN",
}

function account(id: string, fullname: string, role: string) {
  return {
    id,
    fullname,
    email: `${fullname.split(" ")[0]?.toLowerCase()}@vulncase.test`,
    role,
    createdAt: "2026-11-20T12:00:00.000Z",
  }
}

// O back guarda os usuários aqui: o PATCH muda o papel, e a lista seguinte já
// vem com o papel novo. "patchResponse" troca a resposta do PATCH.
function setup({ patchResponse }: { patchResponse?: Response } = {}) {
  const users = [
    account("9", "Admin Demo", "ADMIN"),
    account("1", "Ana Ribeiro", "ANALYST"),
    account("3", "Carla Nogueira", "VIEWER"),
  ]

  fetchMock.mockImplementation((input, init) => {
    const url = new URL(input as string)

    if (url.pathname === "/csrf-token") {
      return Promise.resolve(json({ csrfToken: "t" }))
    }
    if (init?.method === "PATCH") {
      if (patchResponse) return Promise.resolve(patchResponse)
      const id = url.pathname.split("/")[2]
      const target = users.find((item) => item.id === id)
      if (target) {
        target.role = (JSON.parse(String(init.body)) as { role: string }).role
      }
      return Promise.resolve(json(target))
    }
    if (url.pathname === "/users") {
      return Promise.resolve(
        json({
          data: users,
          meta: { page: 1, pageSize: 10, total: users.length, totalPages: 1 },
        }),
      )
    }

    return Promise.resolve(json(admin))
  })
}

function renderAt(path: string) {
  const router = createMemoryRouter(routes, { initialEntries: [path] })

  render(
    <ThemeProvider defaultTheme="light">
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>,
  )

  return { router, user: userEvent.setup() }
}

// Os parâmetros de cada busca da lista de usuários, na ordem.
function userQueries() {
  return fetchMock.mock.calls
    .map(([input]) => new URL(input as string))
    .filter((url) => url.pathname === "/users")
    .map((url) => Object.fromEntries(url.searchParams))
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

describe("usuários (admin)", () => {
  it("lista os usuários e marca quem está logado, sem o botão de mudar", async () => {
    setup()
    renderAt("/admin/users")

    const anaRow = await screen.findByRole("row", { name: /Ana Ribeiro/ })
    expect(within(anaRow).getByText("ana@vulncase.test")).toBeVisible()
    expect(within(anaRow).getByText("Analista")).toBeVisible()
    expect(within(anaRow).getByText("20/11/2026")).toBeVisible()

    const adminRow = screen.getByRole("row", { name: /Admin Demo/ })
    expect(within(adminRow).getByText("Você")).toBeVisible()
    expect(within(adminRow).queryByRole("button")).not.toBeInTheDocument()

    expect(
      screen.getByRole("button", { name: "Mudar o papel de Ana Ribeiro" }),
    ).toBeVisible()
    expect(
      screen.getByRole("button", { name: "Mudar o papel de Carla Nogueira" }),
    ).toBeVisible()
  })

  it("a busca e o filtro vão para a URL e para a API", async () => {
    setup()
    const { router, user } = renderAt("/admin/users")
    await screen.findByRole("row", { name: /Ana Ribeiro/ })

    await user.type(screen.getByLabelText("Buscar por nome ou e-mail"), "ana")
    await waitFor(() =>
      expect(userQueries().at(-1)).toMatchObject({ search: "ana" }),
    )

    await user.click(screen.getByRole("button", { name: "Leitor" }))
    await waitFor(() =>
      expect(userQueries().at(-1)).toMatchObject({
        search: "ana",
        role: "VIEWER",
      }),
    )
    expect(screen.getByRole("button", { name: "Leitor" })).toHaveAttribute(
      "aria-pressed",
      "true",
    )

    const params = new URLSearchParams(router.state.location.search)
    expect(params.get("search")).toBe("ana")
    expect(params.get("role")).toBe("VIEWER")
  })

  it("papel inválido na URL vira todos", async () => {
    setup()
    renderAt("/admin/users?role=ROOT")

    await screen.findByRole("row", { name: /Ana Ribeiro/ })

    expect(userQueries()[0]).not.toHaveProperty("role")
    expect(screen.getByRole("button", { name: "Todos" })).toHaveAttribute(
      "aria-pressed",
      "true",
    )
  })

  it("muda o papel depois de confirmar, e a lista mostra o papel novo", async () => {
    setup()
    const { user } = renderAt("/admin/users")

    await user.click(
      await screen.findByRole("button", {
        name: "Mudar o papel de Ana Ribeiro",
      }),
    )
    const dialog = within(await screen.findByRole("alertdialog"))
    expect(dialog.getByText(/Papel atual: Analista/)).toBeVisible()

    const save = dialog.getByRole("button", { name: "Salvar papel" })
    expect(save).toBeDisabled()

    await user.selectOptions(dialog.getByLabelText("Novo papel"), "VIEWER")
    expect(
      dialog.getByText("Só consulta os projetos de que participa."),
    ).toBeVisible()
    await user.click(save)

    await waitFor(() =>
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
    )
    const anaRow = screen.getByRole("row", { name: /Ana Ribeiro/ })
    expect(within(anaRow).getByText("Leitor")).toBeVisible()

    const patch = fetchMock.mock.calls.find(
      ([, init]) => init?.method === "PATCH",
    )
    expect(new URL(String(patch?.[0])).pathname).toBe("/users/1/role")
    expect(JSON.parse(String(patch?.[1]?.body))).toEqual({ role: "VIEWER" })
  })

  it("se o back recusa, o diálogo fica aberto com a mensagem", async () => {
    setup({
      patchResponse: json({ error: "Usuário não encontrado" }, 404),
    })
    const { user } = renderAt("/admin/users")

    await user.click(
      await screen.findByRole("button", {
        name: "Mudar o papel de Carla Nogueira",
      }),
    )
    const dialog = within(await screen.findByRole("alertdialog"))
    await user.selectOptions(dialog.getByLabelText("Novo papel"), "ANALYST")
    await user.click(dialog.getByRole("button", { name: "Salvar papel" }))

    expect(await dialog.findByRole("alert")).toHaveTextContent(
      "Usuário não encontrado",
    )
    expect(screen.getByRole("alertdialog")).toBeVisible()
  })
})
