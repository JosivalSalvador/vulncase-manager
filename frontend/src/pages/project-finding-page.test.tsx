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

function pageOf(data: unknown[]) {
  return {
    data,
    meta: { page: 1, pageSize: 10, total: data.length, totalPages: 1 },
  }
}

// Prazo em 2020, para estar vencido sem depender do dia em que o teste roda. As
// datas ficam ao meio-dia (UTC), para o dia não mudar em nenhum fuso comum.
const finding = {
  id: "f1",
  title: "SQL Injection no login",
  description: "O campo de login é concatenado na consulta.",
  severity: "HIGH",
  status: "IN_PROGRESS",
  remediation: "Trocar por consultas parametrizadas.",
  owaspCategory: "A03:2021",
  cwe: "CWE-89",
  cve: "CVE-2024-12345",
  dueDate: "2020-01-01T00:00:00.000Z",
  projectId: "p1",
  assetId: "a1",
  reporterId: "1",
  assigneeId: "2",
  createdAt: "2026-11-20T12:00:00.000Z",
  updatedAt: "2026-11-22T12:00:00.000Z",
  asset: { id: "a1", name: "Portal web", type: "WEB" },
  assignee: { id: "2", fullname: "Bruno Tavares" },
  reporter: { id: "1", fullname: "Ana Ribeiro" },
}

const bare = {
  ...finding,
  remediation: null,
  owaspCategory: null,
  cwe: null,
  cve: null,
  dueDate: null,
  assetId: null,
  assigneeId: null,
  asset: null,
  assignee: null,
}

// Datas diferentes das do achado e selos longe de "Em correção" e "Corrigido":
// os testes do detalhe procuram esses textos um a um.
const historyPage = pageOf([
  {
    id: "h1",
    findingId: "f1",
    fromStatus: null,
    toStatus: "OPEN",
    changedById: "1",
    createdAt: "2026-11-21T12:00:00.000Z",
    changedBy: { id: "1", fullname: "Ana Ribeiro" },
  },
  {
    id: "h2",
    findingId: "f1",
    fromStatus: "OPEN",
    toStatus: "ACCEPTED_RISK",
    changedById: "2",
    createdAt: "2026-11-23T12:00:00.000Z",
    changedBy: { id: "2", fullname: "Bruno Tavares" },
  },
])

// Quem está logado é sempre o usuário "1", que registrou o achado.
function setup({
  role = "ANALYST",
  ownerId = "1",
  shown = finding,
  findingResponse,
}: {
  role?: string
  ownerId?: string
  shown?: unknown
  findingResponse?: Response
} = {}) {
  const responses: Record<string, unknown> = {
    "/auth/me": { id: "1", email: "a@a.com", fullname: "Ana", role },
    "/projects/p1": { id: "p1", name: "Portal do Aluno", ownerId },
    "/projects/p1/findings/f1": shown,
    "/projects/p1/findings/f1/history": historyPage,
    "/projects/p1/findings": pageOf([finding]),
    "/projects/p1/assets": pageOf([{ id: "a1", name: "Portal web" }]),
    "/projects/p1/members": pageOf([
      { userId: "2", fullname: "Bruno Tavares" },
    ]),
    "/catalog/owasp": {
      data: [
        {
          code: "A03:2021",
          edition: "2021",
          name: "Injection",
          namePt: "Injeção",
        },
      ],
    },
    "/catalog/cwe": { data: [] },
    "/csrf-token": { csrfToken: "t" },
  }

  fetchMock.mockImplementation((input, init) => {
    const { pathname } = new URL(input as string)

    if (init?.method === "DELETE") {
      return Promise.resolve(new Response(null, { status: 204 }))
    }
    if (init?.method === "POST") return Promise.resolve(json(shown))
    if (pathname === "/projects/p1/findings/f1" && findingResponse) {
      return Promise.resolve(findingResponse)
    }

    return Promise.resolve(json(responses[pathname]))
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

const detailPath = "/projects/p1/findings/f1"

// Quantas vezes o achado foi buscado (GET) desde o começo do teste.
function detailFetches() {
  return fetchMock.mock.calls.filter(
    ([input, init]) =>
      new URL(input as string).pathname === detailPath &&
      (init?.method ?? "GET") === "GET",
  ).length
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

describe("detalhe do achado", () => {
  it("mostra o título, os selos e todos os dados", async () => {
    setup()
    renderAt(detailPath)

    expect(
      await screen.findByRole("heading", { level: 1, name: finding.title }),
    ).toBeVisible()
    expect(screen.getByText("Alta")).toBeVisible()
    expect(screen.getByText("Em correção")).toBeVisible()
    expect(screen.getByText("Portal do Aluno")).toBeVisible()
    expect(screen.getByText(finding.description)).toBeVisible()
    expect(
      screen.getByText("Trocar por consultas parametrizadas."),
    ).toBeVisible()
    expect(screen.getByText("Portal web")).toBeVisible()
    expect(screen.getByText("Bruno Tavares")).toBeVisible()
    expect(screen.getByText("Ana Ribeiro")).toBeVisible()
    expect(screen.getByText("01/01/2020")).toBeVisible()
    expect(screen.getByText("Vencido")).toBeVisible()
    expect(await screen.findByText("A03:2021 - Injeção")).toBeVisible()
    expect(screen.getByText("CWE-89")).toBeVisible()
    expect(screen.getByText("CVE-2024-12345")).toBeVisible()
    expect(screen.getByText(/20\/11\/2026/)).toBeVisible()
    expect(screen.getByText(/22\/11\/2026/)).toBeVisible()
  })

  it("mostra o histórico de status, do mais antigo ao mais novo", async () => {
    setup()
    renderAt(detailPath)

    const region = await screen.findByRole("region", { name: "Histórico" })
    const items = await within(region).findAllByRole("listitem")

    expect(items).toHaveLength(2)
    expect(items[0]).toHaveTextContent("por Ana Ribeiro")
    expect(items[1]).toHaveTextContent("por Bruno Tavares")
  })

  it("diz o que está vazio, em vez de deixar o campo em branco", async () => {
    setup({ shown: bare })
    renderAt(detailPath)

    expect(await screen.findByText("Sem ativo")).toBeVisible()
    expect(screen.getByText("Sem responsável")).toBeVisible()
    expect(screen.getByText("Sem prazo")).toBeVisible()
    expect(screen.getByText("Sem categoria")).toBeVisible()
    expect(screen.getByText("Nenhuma correção proposta ainda.")).toBeVisible()
    expect(screen.getAllByText("Não informado")).toHaveLength(2)
    expect(screen.queryByText("Vencido")).not.toBeInTheDocument()
  })

  it("achado fechado não aparece como vencido", async () => {
    setup({ shown: { ...finding, status: "FIXED" } })
    renderAt(detailPath)

    expect(await screen.findByText("Corrigido")).toBeVisible()
    expect(screen.queryByText("Vencido")).not.toBeInTheDocument()
  })

  it("mostra o erro e o caminho de volta quando o achado não existe", async () => {
    setup({ findingResponse: json({ error: "Achado não encontrado" }, 404) })
    renderAt(detailPath)

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Achado não encontrado",
    )
    expect(
      screen.getByRole("link", { name: "Voltar para os achados" }),
    ).toHaveAttribute("href", "/projects/p1/findings")
  })

  it("o título da lista leva ao detalhe", async () => {
    setup()
    const { router, user } = renderAt("/projects/p1/findings")

    await user.click(await screen.findByRole("link", { name: finding.title }))

    expect(router.state.location.pathname).toBe(detailPath)
    expect(
      await screen.findByRole("heading", { level: 1, name: finding.title }),
    ).toBeVisible()
  })
})

describe("ações no detalhe", () => {
  it("leitor só consulta", async () => {
    setup({ role: "VIEWER" })
    renderAt(detailPath)

    expect(await screen.findByText(finding.description)).toBeVisible()
    expect(
      screen.queryByRole("button", { name: "Editar" }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "Excluir de vez" }),
    ).not.toBeInTheDocument()
    expect(
      screen.queryByRole("button", { name: "Mudar status" }),
    ).not.toBeInTheDocument()
  })

  it("analista vê o controle para mudar o status", async () => {
    setup()
    renderAt(detailPath)

    expect(
      await screen.findByRole("button", { name: "Mudar status" }),
    ).toBeVisible()
  })

  it("analista que não registrou nem é dono só edita", async () => {
    setup({
      ownerId: "9",
      shown: {
        ...finding,
        reporterId: "2",
        reporter: { id: "2", fullname: "B" },
      },
    })
    renderAt(detailPath)

    expect(await screen.findByRole("button", { name: "Editar" })).toBeVisible()
    expect(
      screen.queryByRole("button", { name: "Arquivar" }),
    ).not.toBeInTheDocument()
  })

  it("editar abre o formulário já preenchido", async () => {
    setup()
    const { user } = renderAt(detailPath)

    await user.click(await screen.findByRole("button", { name: "Editar" }))
    const form = within(await screen.findByRole("dialog"))

    expect(await form.findByLabelText("Título")).toHaveValue(finding.title)
    expect(form.getByLabelText("Severidade")).toHaveValue("HIGH")
  })

  it("ADMIN exclui de vez: confirma, apaga e volta para a lista sem buscar o achado de novo", async () => {
    setup({ role: "ADMIN" })
    const { router, user } = renderAt(detailPath)

    await user.click(
      await screen.findByRole("button", { name: "Excluir de vez" }),
    )
    const dialog = within(await screen.findByRole("alertdialog"))
    await user.click(dialog.getByRole("button", { name: "Excluir de vez" }))

    await waitFor(() =>
      expect(router.state.location.pathname).toBe("/projects/p1/findings"),
    )
    expect(
      await screen.findByRole("heading", { level: 1, name: "Achados" }),
    ).toBeVisible()
    // Uma busca só, a de quando a página abriu: refazê-la daria 404.
    expect(detailFetches()).toBe(1)
  })

  it("cancelar a exclusão fica na página", async () => {
    setup({ role: "ADMIN" })
    const { router, user } = renderAt(detailPath)

    await user.click(
      await screen.findByRole("button", { name: "Excluir de vez" }),
    )
    const dialog = within(await screen.findByRole("alertdialog"))
    await user.click(dialog.getByRole("button", { name: "Cancelar" }))

    await waitFor(() =>
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
    )
    expect(router.state.location.pathname).toBe(detailPath)
  })
})

describe("arquivamento no detalhe", () => {
  const archived = {
    ...finding,
    archivedAt: "2026-12-01T12:00:00.000Z",
    archivedById: "1",
    archiveReason: "Registro repetido do XSS da busca.",
    archivedBy: { id: "1", fullname: "Ana Ribeiro" },
  }

  it("quem registrou arquiva, mas não exclui de vez", async () => {
    setup()
    const { user } = renderAt(detailPath)

    await user.click(await screen.findByRole("button", { name: "Arquivar" }))
    expect(
      screen.queryByRole("button", { name: "Excluir de vez" }),
    ).not.toBeInTheDocument()

    const dialog = within(await screen.findByRole("alertdialog"))
    await user.type(dialog.getByLabelText("Motivo"), "Fora do escopo.")
    await user.click(dialog.getByRole("button", { name: "Arquivar" }))

    await waitFor(() =>
      expect(
        fetchMock.mock.calls.some(
          ([input, init]) =>
            init?.method === "POST" &&
            new URL(input as string).pathname === `${detailPath}/archive`,
        ),
      ).toBe(true),
    )
  })

  it("achado arquivado mostra o motivo, só deixa restaurar e esconde o status", async () => {
    setup({ shown: archived })
    renderAt(detailPath)

    expect(await screen.findByText("Achado arquivado")).toBeVisible()
    expect(screen.getByText(archived.archiveReason)).toBeVisible()
    expect(screen.getByRole("button", { name: "Restaurar" })).toBeVisible()
    for (const name of ["Editar", "Arquivar", "Mudar status"]) {
      expect(screen.queryByRole("button", { name })).not.toBeInTheDocument()
    }
  })
})
