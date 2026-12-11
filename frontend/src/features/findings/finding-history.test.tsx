import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { FindingHistory } from "./finding-history"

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
})

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

const ana = { id: "1", fullname: "Ana Ribeiro" }
const bruno = { id: "2", fullname: "Bruno Tavares" }

function entry(
  id: string,
  from: string | null,
  to: string,
  by: { id: string; fullname: string },
  note: string | null = null,
) {
  return {
    id,
    findingId: "f1",
    fromStatus: from,
    toStatus: to,
    note,
    changedById: by.id,
    createdAt: "2026-11-21T12:00:00.000Z",
    changedBy: by,
  }
}

function pageOf(data: unknown[], page = 1, totalPages = 1) {
  return {
    data,
    meta: { page, pageSize: 10, total: data.length, totalPages },
  }
}

// "respond" recebe o número da página pedida e devolve a resposta do back.
function setup(respond: (page: number) => Response) {
  fetchMock.mockImplementation((input) =>
    Promise.resolve(
      respond(Number(new URL(input as string).searchParams.get("page") ?? 1)),
    ),
  )

  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <FindingHistory projectId="p1" findingId="f1" />
    </QueryClientProvider>,
  )

  return userEvent.setup()
}

describe("FindingHistory", () => {
  it("mostra a criação e cada mudança, na ordem, com quem mudou", async () => {
    setup(() =>
      json(
        pageOf([
          entry("h1", null, "OPEN", ana),
          entry("h2", "OPEN", "IN_PROGRESS", bruno),
        ]),
      ),
    )

    const items = await screen.findAllByRole("listitem")

    expect(items).toHaveLength(2)
    expect(items[0]).toHaveTextContent(/Achado registrado como\s*Aberto/)
    expect(items[0]).toHaveTextContent("por Ana Ribeiro")
    expect(items[1]).toHaveTextContent(/Aberto.*para\s*Em correção/)
    expect(items[1]).toHaveTextContent("por Bruno Tavares")
  })

  it("mostra a justificativa da mudança, quando existe", async () => {
    setup(() =>
      json(
        pageOf([
          entry("h1", null, "OPEN", ana),
          entry(
            "h2",
            "OPEN",
            "ACCEPTED_RISK",
            bruno,
            "Risco baixo; revisar no próximo ciclo.",
          ),
        ]),
      ),
    )

    const items = await screen.findAllByRole("listitem")

    expect(items[0]?.querySelector("blockquote")).toBeNull()
    expect(items[1]).toHaveTextContent("Risco baixo; revisar no próximo ciclo.")
  })

  it("mostra o arquivamento e a restauração, com o motivo", async () => {
    setup(() =>
      json(
        pageOf([
          entry("h1", null, "OPEN", ana),
          {
            ...entry("h2", "OPEN", "OPEN", ana, "Registro repetido."),
            action: "ARCHIVED",
          },
          { ...entry("h3", "OPEN", "OPEN", bruno), action: "RESTORED" },
        ]),
      ),
    )

    const items = await screen.findAllByRole("listitem")

    expect(items[1]).toHaveTextContent("Achado arquivado")
    expect(items[1]).toHaveTextContent("Registro repetido.")
    expect(items[2]).toHaveTextContent("Achado restaurado")
    expect(items[2]).toHaveTextContent("por Bruno Tavares")
  })

  it("pagina o histórico", async () => {
    const user = setup((page) =>
      json(
        pageOf(
          [
            page === 1
              ? entry("h1", null, "OPEN", ana)
              : entry("h2", "OPEN", "FIXED", bruno),
          ],
          page,
          2,
        ),
      ),
    )

    expect(await screen.findByText(/por Ana Ribeiro/)).toBeVisible()
    expect(screen.getByText("Página 1 de 2")).toBeVisible()

    await user.click(screen.getByRole("button", { name: "Próxima" }))

    expect(await screen.findByText(/por Bruno Tavares/)).toBeVisible()
    expect(screen.getByText("Página 2 de 2")).toBeVisible()

    const pages = fetchMock.mock.calls
      .map(([input]) => new URL(input as string))
      .filter((url) => url.pathname === "/projects/p1/findings/f1/history")
      .map((url) => url.searchParams.get("page"))
    expect(pages).toEqual(["1", "2"])
  })

  it("mostra o erro do servidor", async () => {
    setup(() => json({ error: "Achado não encontrado" }, 404))

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Achado não encontrado",
    )
  })
})
