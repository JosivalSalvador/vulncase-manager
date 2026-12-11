import { QueryClientProvider } from "@tanstack/react-query"
import { render, screen, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { createMemoryRouter } from "react-router"
import { RouterProvider } from "react-router/dom"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { routes } from "@/app/routes"
import { ThemeProvider } from "@/components/theme-provider"
import { resetCsrfToken } from "@/lib/api"
import { createQueryClient } from "@/lib/query-client"
import { queryKeys } from "@/lib/query-keys"

const fetchMock = vi.fn<typeof fetch>()
const ana = { id: "1", email: "ana@a.com", fullname: "Ana", role: "ANALYST" }
const stats = {
  totals: {
    total: 12,
    open: 8,
    openCritical: 1,
    overdue: 4,
    stale: 3,
    staleDays: 30,
    bySeverity: { CRITICAL: 3, HIGH: 5, MEDIUM: 4, LOW: 0, INFO: 0 },
    openBySeverity: { CRITICAL: 1, HIGH: 4, MEDIUM: 3, LOW: 0, INFO: 0 },
    byStatus: {
      OPEN: 6,
      IN_PROGRESS: 2,
      FIXED: 1,
      VERIFIED: 1,
      ACCEPTED_RISK: 1,
      FALSE_POSITIVE: 1,
    },
  },
  projects: [
    {
      id: "p1",
      name: "Portal do Aluno",
      total: 7,
      open: 3,
      openCritical: 0,
      overdue: 2,
      stale: 2,
      awaitingVerification: 1,
    },
    {
      id: "p2",
      name: "Rede da Filial",
      total: 5,
      open: 5,
      openCritical: 1,
      overdue: 2,
      stale: 1,
      awaitingVerification: 0,
    },
  ],
}
const projectStats = {
  total: 7,
  open: 3,
  overdue: 2,
  stale: 2,
  staleDays: 30,
  bySeverity: { CRITICAL: 0, HIGH: 4, MEDIUM: 2, LOW: 1, INFO: 0 },
  openBySeverity: { CRITICAL: 0, HIGH: 3, MEDIUM: 0, LOW: 0, INFO: 0 },
  byStatus: {
    OPEN: 2,
    IN_PROGRESS: 1,
    FIXED: 1,
    VERIFIED: 2,
    ACCEPTED_RISK: 1,
    FALSE_POSITIVE: 0,
  },
  byOwasp: [],
  openByOwasp: [],
}
const summary = {
  generatedOn: "2026-12-11",
  staleDays: 30,
  text: "Resumo.",
  highlights: [],
  priorities: [
    {
      id: "f1",
      title: "Chave de API exposta no repositório",
      severity: "HIGH",
      status: "OPEN",
      overdue: true,
      stale: false,
      dueDate: "2026-11-01",
      assigneeName: null,
    },
  ],
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })
}

function respondStatsWith(response: () => Response) {
  fetchMock.mockImplementation((input) => {
    const { pathname } = new URL(input as string)

    if (pathname === "/stats") return Promise.resolve(response())
    if (pathname === "/projects/p1/stats") {
      return Promise.resolve(json(projectStats))
    }
    if (pathname === "/projects/p1/summary") {
      return Promise.resolve(json(summary))
    }

    return Promise.resolve(json(ana))
  })
}

function itemsOf(list: HTMLElement): (string | null)[] {
  return within(list)
    .getAllByRole("listitem")
    .map((item) => item.textContent)
}

function renderAt(path: string, queryClient = createQueryClient()) {
  render(
    <ThemeProvider defaultTheme="light">
      <QueryClientProvider client={queryClient}>
        <RouterProvider
          router={createMemoryRouter(routes, { initialEntries: [path] })}
        />
      </QueryClientProvider>
    </ThemeProvider>,
  )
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

describe("dashboard", () => {
  it("mostra os quatro indicadores, sem o total como indicador principal", async () => {
    respondStatsWith(() => json(stats))

    renderAt("/")

    const kpis = await screen.findByRole("list", { name: "Indicadores" })
    expect(itemsOf(kpis)).toEqual([
      "Pendentes de correção8",
      "Críticos pendentes1",
      "Vencidos4",
      "Parados há mais de 30 dias3",
    ])
    // Com todos os projetos não há uma lista única para abrir.
    expect(within(kpis).queryByRole("link")).not.toBeInTheDocument()
  })

  it("não destaca como urgente um indicador zerado", async () => {
    respondStatsWith(() =>
      json({ ...stats, totals: { ...stats.totals, openCritical: 0 } }),
    )

    renderAt("/")

    const kpis = await screen.findByRole("list", { name: "Indicadores" })
    const critical = within(kpis).getByText("0")
    expect(critical).not.toHaveClass("text-tone-danger")
    expect(within(kpis).getByText("4")).toHaveClass("text-tone-warning")
  })

  it("mostra só a severidade dos pendentes, somando o mesmo que o indicador", async () => {
    respondStatsWith(() => json(stats))

    renderAt("/")

    const severity = await screen.findByRole("list", {
      name: "Severidade dos pendentes",
    })
    expect(itemsOf(severity)).toEqual([
      "Crítica1",
      "Alta4",
      "Média3",
      "Baixa0",
      "Informativa0",
    ])
    // 1 + 4 + 3 = 8, o mesmo de "Pendentes de correção".
    expect(
      within(screen.getByRole("list", { name: "Indicadores" })).getByText("8"),
    ).toBeInTheDocument()
    // Sem seletor de recorte: o painel mostra só a situação atual.
    expect(
      screen.queryByRole("button", { name: "Todos os achados" }),
    ).not.toBeInTheDocument()
  })

  it("mostra o fluxo de resolução com os desdobramentos do encerrado", async () => {
    respondStatsWith(() => json(stats))

    renderAt("/")

    const flow = await screen.findByRole("list", {
      name: "Etapas do fluxo de resolução",
    })
    const stages = within(flow)
      .getAllByRole("listitem")
      .filter((item) => item.parentElement === flow)
    expect(stages.map((stage) => stage.textContent)).toEqual([
      "Aberto6",
      "Em correção2",
      "Aguardando verificação1",
      "Encerrado3Verificado1Risco aceito1Falso positivo1",
    ])
  })

  it("aponta, em atenção prioritária, os projetos com atalho para a lista filtrada", async () => {
    respondStatsWith(() => json(stats))

    renderAt("/")

    const attention = await screen.findByRole("list", {
      name: "Atenção prioritária",
    })
    expect(
      within(attention).getByRole("link", {
        name: "Rede da Filial: 1 críticos pendentes",
      }),
    ).toHaveAttribute(
      "href",
      "/projects/p2/findings?severity=CRITICAL&status=OPEN%2CIN_PROGRESS",
    )
    expect(
      within(attention).getByRole("link", {
        name: "Portal do Aluno: 1 aguardando verificação",
      }),
    ).toHaveAttribute("href", "/projects/p1/findings?status=FIXED")
    expect(
      within(attention).getByRole("link", {
        name: "Portal do Aluno: 2 parados há mais de 30 dias",
      }),
    ).toHaveAttribute("href", "/projects/p1/findings?stale=30")
  })

  it("ordena os projetos por necessidade de atenção", async () => {
    respondStatsWith(() => json(stats))

    renderAt("/")

    const projects = await screen.findByRole("list", { name: "Projetos" })
    const links = within(projects).getAllByRole("link")
    // O da Filial tem crítico pendente: vem primeiro, mesmo depois no alfabeto.
    expect(links.map((link) => link.textContent)).toEqual([
      "Rede da Filial",
      "Portal do Aluno",
    ])
    expect(links[1]).toHaveAttribute("href", "/projects/p1")
  })

  it("com um projeto escolhido, usa os números dele e leva para os achados", async () => {
    respondStatsWith(() => json(stats))
    const user = userEvent.setup()

    renderAt("/")

    await user.selectOptions(
      await screen.findByLabelText("Projeto"),
      "Portal do Aluno",
    )

    const kpis = await screen.findByRole("list", { name: "Indicadores" })
    await vi.waitFor(() =>
      expect(
        within(kpis).getByRole("link", { name: /Pendentes de correção\s*3/ }),
      ).toHaveAttribute(
        "href",
        "/projects/p1/findings?status=OPEN%2CIN_PROGRESS",
      ),
    )
    expect(
      within(kpis).getByRole("link", { name: /Vencidos\s*2/ }),
    ).toHaveAttribute("href", "/projects/p1/findings?overdue=true")
    // A atenção prioritária vira a lista de achados do projeto.
    expect(
      await screen.findByRole("link", {
        name: "Chave de API exposta no repositório",
      }),
    ).toHaveAttribute("href", "/projects/p1/findings/f1")
    expect(
      screen.queryByRole("list", { name: "Projetos" }),
    ).not.toBeInTheDocument()
  })

  it("avisa quando a pessoa não participa de nenhum projeto", async () => {
    respondStatsWith(() => json({ ...stats, projects: [] }))

    renderAt("/")

    expect(
      await screen.findByText("Você ainda não participa de nenhum projeto."),
    ).toBeInTheDocument()
  })

  it("mostra o erro e permite tentar de novo", async () => {
    respondStatsWith(() => json({ error: "Dados inválidos" }, 400))
    renderAt("/")
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Dados inválidos",
    )

    respondStatsWith(() => json(stats))
    await userEvent.click(
      screen.getByRole("button", { name: "Tentar de novo" }),
    )

    expect(
      await screen.findByRole("link", { name: "Portal do Aluno" }),
    ).toBeInTheDocument()
  })

  it("quem entra não herda os números da sessão anterior", async () => {
    const queryClient = createQueryClient()
    queryClient.setQueryData(queryKeys.overallStats, stats)
    fetchMock.mockImplementation((input) => {
      const { pathname } = new URL(input as string)

      if (pathname === "/csrf-token") {
        return Promise.resolve(json({ csrfToken: "t" }))
      }
      if (pathname === "/auth/login") return Promise.resolve(json(ana))

      return Promise.resolve(json({ error: "Não autenticado" }, 401))
    })
    renderAt("/login", queryClient)
    const user = userEvent.setup()

    await user.type(await screen.findByLabelText("E-mail"), "ana@a.com")
    await user.type(screen.getByLabelText("Senha"), "senhaSegura123")
    await user.click(screen.getByRole("button", { name: "Entrar" }))

    await vi.waitFor(() =>
      expect(queryClient.getQueryData(queryKeys.overallStats)).toBeUndefined(),
    )
  })
})
