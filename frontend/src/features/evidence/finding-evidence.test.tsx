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

const base = "/projects/p1/findings/f1"

const finding = {
  id: "f1",
  title: "SQL Injection no login",
  description: "O campo de login é concatenado na consulta.",
  severity: "HIGH",
  status: "OPEN",
  remediation: null,
  owaspCategory: null,
  cwe: null,
  cve: null,
  dueDate: null,
  projectId: "p1",
  assetId: null,
  reporterId: "2",
  assigneeId: null,
  createdAt: "2026-11-20T12:00:00.000Z",
  updatedAt: "2026-11-20T12:00:00.000Z",
  asset: null,
  assignee: null,
  reporter: { id: "2", fullname: "Bruno Tavares" },
}

// Enviada pelo usuário "2". Quem está logado é sempre o "1".
const print = {
  id: "e1",
  originalName: "print-login.png",
  mimeType: "image/png",
  size: 2048,
  createdAt: "2026-11-21T10:00:00.000Z",
  uploadedBy: { id: "2", fullname: "Bruno Tavares" },
}

function setup({
  role = "ANALYST",
  ownerId = "3",
  evidence = [print],
  shown = finding,
}: {
  role?: string
  ownerId?: string
  evidence?: unknown[]
  shown?: unknown
} = {}) {
  let list = [...evidence]

  fetchMock.mockImplementation((input, init) => {
    const { pathname } = new URL(input as string)
    const method = init?.method ?? "GET"

    if (method === "POST" && pathname === `${base}/evidence`) {
      const file = (init?.body as FormData).get("file") as File
      const created = {
        ...print,
        id: "e2",
        originalName: file.name,
        mimeType: file.type,
        size: file.size,
        uploadedBy: { id: "1", fullname: "Ana Ribeiro" },
      }
      list = [...list, created]
      return Promise.resolve(json(created, 201))
    }
    if (method === "DELETE" && pathname === `${base}/evidence/e1`) {
      list = list.filter((item) => (item as { id: string }).id !== "e1")
      return Promise.resolve(new Response(null, { status: 204 }))
    }

    const responses: Record<string, () => Response> = {
      "/auth/me": () =>
        json({ id: "1", email: "a@a.com", fullname: "Ana", role }),
      "/projects/p1": () =>
        json({ id: "p1", name: "Portal do Aluno", ownerId }),
      [base]: () => json(shown),
      [`${base}/history`]: () =>
        json({
          data: [],
          meta: { page: 1, pageSize: 10, total: 0, totalPages: 1 },
        }),
      [`${base}/evidence`]: () => json({ data: list }),
      "/catalog/owasp": () => json({ data: [] }),
      "/csrf-token": () => json({ csrfToken: "t" }),
    }

    const respond = responses[pathname]
    return Promise.resolve(respond ? respond() : json({}, 404))
  })
}

function calls(method: string, path: string) {
  return fetchMock.mock.calls.filter(
    ([input, init]) =>
      (init?.method ?? "GET") === method &&
      new URL(input as string).pathname === path,
  )
}

function renderPage() {
  const router = createMemoryRouter(routes, { initialEntries: [base] })

  render(
    <ThemeProvider defaultTheme="light">
      <QueryClientProvider client={createQueryClient()}>
        <RouterProvider router={router} />
      </QueryClientProvider>
    </ThemeProvider>,
  )

  return userEvent.setup()
}

async function evidenceSection() {
  return within(await screen.findByRole("region", { name: "Evidências" }))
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

describe("evidências na página do achado", () => {
  it("lista as evidências com link de download", async () => {
    setup()
    renderPage()

    const section = await evidenceSection()
    expect(await section.findByText("print-login.png")).toBeInTheDocument()
    expect(section.getByText(/2 KB · Bruno Tavares/)).toBeInTheDocument()
    expect(
      section.getByRole("link", { name: "Baixar print-login.png" }),
    ).toHaveAttribute("href", `http://api.test${base}/evidence/e1/download`)
  })

  it("avisa quando não há evidência", async () => {
    setup({ evidence: [] })
    renderPage()

    const section = await evidenceSection()
    expect(
      await section.findByText("Nenhuma evidência ainda."),
    ).toBeInTheDocument()
  })

  it("envia o arquivo como multipart e mostra na lista", async () => {
    setup()
    const user = renderPage()

    const input = await screen.findByLabelText("Arquivo de evidência")
    const file = new File(["conteudo"], "log.txt", { type: "text/plain" })
    await user.upload(input, file)

    await waitFor(() =>
      expect(calls("POST", `${base}/evidence`)).toHaveLength(1),
    )
    const body = calls("POST", `${base}/evidence`)[0]?.[1]?.body
    expect(body).toBeInstanceOf(FormData)
    expect((body as FormData).get("file")).toBe(file)

    const section = await evidenceSection()
    expect(await section.findByText("log.txt")).toBeInTheDocument()
  })

  it("recusa arquivo grande sem chamar a API", async () => {
    setup()
    const user = renderPage()

    const input = await screen.findByLabelText("Arquivo de evidência")
    const big = new File([new Uint8Array(5 * 1024 * 1024 + 1)], "grande.png", {
      type: "image/png",
    })
    await user.upload(input, big)

    expect(
      await screen.findByText("O arquivo passa de 5 MB."),
    ).toBeInTheDocument()
    expect(calls("POST", `${base}/evidence`)).toHaveLength(0)
  })

  it("não mostra excluir para quem não enviou nem é dono", async () => {
    setup()
    renderPage()

    const section = await evidenceSection()
    await section.findByText("print-login.png")
    expect(
      section.queryByRole("button", { name: "Excluir print-login.png" }),
    ).not.toBeInTheDocument()
  })

  it("o dono do projeto exclui depois de confirmar", async () => {
    setup({ ownerId: "1" })
    const user = renderPage()

    const section = await evidenceSection()
    await user.click(
      await section.findByRole("button", { name: "Excluir print-login.png" }),
    )
    const dialog = await screen.findByRole("alertdialog")
    await user.click(within(dialog).getByRole("button", { name: "Excluir" }))

    await waitFor(() =>
      expect(calls("DELETE", `${base}/evidence/e1`)).toHaveLength(1),
    )
    expect(
      await section.findByText("Nenhuma evidência ainda."),
    ).toBeInTheDocument()
  })

  it("ADMIN também pode excluir", async () => {
    setup({ role: "ADMIN" })
    renderPage()

    const section = await evidenceSection()
    expect(
      await section.findByRole("button", { name: "Excluir print-login.png" }),
    ).toBeInTheDocument()
  })

  it("VIEWER só vê e baixa: sem enviar nem excluir", async () => {
    setup({ role: "VIEWER", ownerId: "1" })
    renderPage()

    const section = await evidenceSection()
    expect(await section.findByText("print-login.png")).toBeInTheDocument()
    expect(
      section.getByRole("link", { name: "Baixar print-login.png" }),
    ).toBeInTheDocument()
    expect(
      section.queryByRole("button", { name: "Enviar arquivo" }),
    ).not.toBeInTheDocument()
    expect(
      section.queryByRole("button", { name: "Excluir print-login.png" }),
    ).not.toBeInTheDocument()
  })

  it("achado arquivado: só lista e baixa, e explica por quê", async () => {
    setup({
      ownerId: "1",
      shown: {
        ...finding,
        archivedAt: "2026-12-01T12:00:00.000Z",
        archivedById: "1",
        archiveReason: "Registro repetido.",
        archivedBy: { id: "1", fullname: "Ana" },
      },
    })
    renderPage()

    const section = await evidenceSection()
    expect(await section.findByText("print-login.png")).toBeInTheDocument()
    expect(
      section.getByText(/Restaure o achado para enviar ou excluir/),
    ).toBeInTheDocument()
    expect(
      section.queryByRole("button", { name: "Enviar arquivo" }),
    ).not.toBeInTheDocument()
    expect(
      section.queryByRole("button", { name: "Excluir print-login.png" }),
    ).not.toBeInTheDocument()
  })

  it("com 10 evidências, avisa o limite e esconde o envio", async () => {
    setup({
      evidence: Array.from({ length: 10 }, (_, index) => ({
        ...print,
        id: `e${index + 10}`,
        originalName: `print-${index}.png`,
      })),
    })
    renderPage()

    const section = await evidenceSection()
    expect(
      await section.findByText(/Limite de 10 evidências atingido/),
    ).toBeInTheDocument()
    expect(
      section.queryByRole("button", { name: "Enviar arquivo" }),
    ).not.toBeInTheDocument()
  })
})
