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

type Part = "project" | "stats" | "catalog" | "summary"

const fetchMock = vi.fn<typeof fetch>()
const ana = { id: "1", email: "ana@a.com", fullname: "Ana", role: "ANALYST" }
const project = {
  id: "p1",
  name: "Portal RH",
  description: "Intranet do RH",
  ownerId: "1",
  createdAt: "2026-11-20T12:00:00.000Z",
  updatedAt: "2026-11-20T12:00:00.000Z",
}
const stats = {
  total: 9,
  open: 6,
  overdue: 2,
  stale: 1,
  staleDays: 30,
  bySeverity: { CRITICAL: 2, HIGH: 3, MEDIUM: 4, LOW: 0, INFO: 0 },
  openBySeverity: { CRITICAL: 1, HIGH: 2, MEDIUM: 3, LOW: 0, INFO: 0 },
  byStatus: {
    OPEN: 4,
    IN_PROGRESS: 2,
    FIXED: 1,
    VERIFIED: 1,
    ACCEPTED_RISK: 1,
    FALSE_POSITIVE: 0,
  },
  byOwasp: [
    { category: "A03:2021", count: 4 },
    { category: "A01:2025", count: 1 },
  ],
  openByOwasp: [{ category: "A03:2021", count: 3 }],
}
const catalog = {
  data: [
    { code: "A03:2021", edition: "2021", name: "Injection", namePt: "Injeção" },
    {
      code: "A01:2025",
      edition: "2025",
      name: "Broken Access Control",
      namePt: "Quebra de Controle de Acesso",
    },
  ],
}
const summary = {
  generatedOn: "2026-11-26",
  staleDays: 30,
  text: [
    "O projeto Portal RH tem 9 achados no total, e 6 continuam abertos.",
    "Entre os abertos: 1 crítico, 2 altos e 3 médios.",
    "Para tratar primeiro:\n1. Crítica: Injeção de SQL no login (vencido)\n2. Alta: Cookie sem Secure",
  ].join("\n\n"),
  priorities: [
    {
      id: "f1",
      title: "Injeção de SQL no login",
      severity: "CRITICAL",
      status: "IN_PROGRESS",
      overdue: true,
      stale: true,
      dueDate: "2026-11-01",
      assigneeName: "Bruno Lima",
    },
    {
      id: "f2",
      title: "Cookie sem Secure",
      severity: "HIGH",
      status: "OPEN",
      overdue: false,
      stale: false,
      dueDate: null,
      assigneeName: null,
    },
  ],
  highlights: [
    {
      kind: "SEVERE_CONCENTRATION",
      count: 3,
      text: "3 de 6 pendentes são de severidade crítica ou alta.",
    },
    {
      kind: "AWAITING_VERIFICATION",
      count: 1,
      text: "1 achado corrigido aguarda verificação.",
    },
  ],
}

function json(body: unknown, status = 200) {
  return new Response(JSON.stringify(body), {
    status,
    headers: { "content-type": "application/json" },
  })
}

// Cada parte responde o padrão, a menos que o teste troque a resposta.
// (Erros 4xx: o cliente de consultas não tenta de novo.)
function respond(overrides: Partial<Record<Part, () => Response>> = {}) {
  const parts: Record<Part, () => Response> = {
    project: () => json(project),
    stats: () => json(stats),
    catalog: () => json(catalog),
    summary: () => json(summary),
    ...overrides,
  }

  fetchMock.mockImplementation((input) => {
    const { pathname } = new URL(input as string)

    if (pathname === "/projects/p1") return Promise.resolve(parts.project())
    if (pathname === "/projects/p1/stats") return Promise.resolve(parts.stats())
    if (pathname === "/projects/p1/summary") {
      return Promise.resolve(parts.summary())
    }
    if (pathname === "/catalog/owasp") return Promise.resolve(parts.catalog())

    return Promise.resolve(json(ana))
  })
}

function renderAt(path: string) {
  render(
    <ThemeProvider defaultTheme="light">
      <QueryClientProvider client={createQueryClient()}>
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

function itemsOf(list: HTMLElement): (string | null)[] {
  return within(list)
    .getAllByRole("listitem")
    .map((item) => item.textContent)
}

afterEach(() => {
  fetchMock.mockReset()
  vi.unstubAllEnvs()
  vi.unstubAllGlobals()
})

describe("cabeçalho e navegação", () => {
  it("mostra o projeto, o identificador e as abas, com a atual marcada", async () => {
    respond()

    renderAt("/projects/p1")

    expect(
      await screen.findByRole("heading", { level: 1, name: "Portal RH" }),
    ).toBeInTheDocument()
    expect(screen.getByText("Intranet do RH")).toBeInTheDocument()
    expect(screen.getByText("PR")).toBeInTheDocument()

    const tabs = screen.getByRole("navigation", { name: "Seções do projeto" })
    expect(
      within(tabs).getByRole("link", { name: "Visão geral" }),
    ).toHaveAttribute("aria-current", "page")
    expect(within(tabs).getByRole("link", { name: "Achados" })).toHaveAttribute(
      "href",
      "/projects/p1/findings",
    )
    expect(within(tabs).getByRole("link", { name: "Ativos" })).toHaveAttribute(
      "href",
      "/projects/p1/assets",
    )
    expect(within(tabs).getByRole("link", { name: "Membros" })).toHaveAttribute(
      "href",
      "/projects/p1/members",
    )
    expect(
      screen.getByRole("link", { name: "Voltar para projetos" }),
    ).toHaveAttribute("href", "/projects")
  })

  it("agrupa o relatório em Markdown e em CSV no menu de exportar", async () => {
    respond()
    const user = userEvent.setup()

    renderAt("/projects/p1")

    await user.click(
      await screen.findByRole("button", { name: "Exportar relatório" }),
    )

    const markdown = await screen.findByRole("menuitem", {
      name: "Relatório em Markdown",
    })
    expect(markdown).toHaveAttribute(
      "href",
      "http://api.test/projects/p1/report?format=md",
    )
    expect(markdown).toHaveAttribute("target", "_blank")
    expect(
      screen.getByRole("menuitem", { name: "Relatório em CSV" }),
    ).toHaveAttribute("href", "http://api.test/projects/p1/report?format=csv")
  })

  it("mostra o erro e o caminho de volta quando o projeto não abre", async () => {
    respond({ project: () => json({ error: "Projeto não encontrado" }, 404) })

    renderAt("/projects/p1")

    expect(await screen.findByText("Projeto não encontrado")).toHaveAttribute(
      "role",
      "alert",
    )
    expect(
      screen.getByRole("link", { name: "Voltar para os projetos" }),
    ).toHaveAttribute("href", "/projects")
  })
})

describe("indicadores e gráficos", () => {
  it("usa os mesmos indicadores do dashboard, levando à lista filtrada", async () => {
    respond()

    renderAt("/projects/p1")

    const kpis = await screen.findByRole("list", { name: "Indicadores" })
    expect(
      within(kpis).getByRole("link", { name: /Críticos pendentes\s*1/ }),
    ).toHaveAttribute(
      "href",
      "/projects/p1/findings?severity=CRITICAL&status=OPEN%2CIN_PROGRESS",
    )
    expect(
      within(kpis).getByRole("link", {
        name: /Parados há mais de 30 dias\s*1/,
      }),
    ).toHaveAttribute("href", "/projects/p1/findings?stale=30")
  })

  it("severidade dos pendentes e fluxo levam aos achados filtrados", async () => {
    respond()

    renderAt("/projects/p1")

    const severity = await screen.findByRole("list", {
      name: "Severidade dos pendentes",
    })
    expect(itemsOf(severity)).toEqual([
      "Crítica1",
      "Alta2",
      "Média3",
      "Baixa0",
      "Informativa0",
    ])
    expect(
      within(severity).getByRole("link", { name: "Alta" }),
    ).toHaveAttribute(
      "href",
      "/projects/p1/findings?severity=HIGH&status=OPEN%2CIN_PROGRESS",
    )

    const flow = screen.getByRole("list", {
      name: "Etapas do fluxo de resolução",
    })
    expect(
      within(flow).getByRole("link", { name: /Aguardando verificação/ }),
    ).toHaveAttribute("href", "/projects/p1/findings?status=FIXED")
    expect(
      within(flow).getByRole("link", { name: /Encerrado/ }),
    ).toHaveAttribute(
      "href",
      "/projects/p1/findings?status=VERIFIED%2CACCEPTED_RISK%2CFALSE_POSITIVE",
    )
    expect(
      within(flow).getByRole("link", { name: "Risco aceito" }),
    ).toHaveAttribute("href", "/projects/p1/findings?status=ACCEPTED_RISK")
    // Aberto + Em correção = o mesmo número do indicador de pendentes.
    expect(
      screen.getByRole("link", { name: "Pendentes de correção" }).parentElement,
    ).toHaveTextContent("Pendentes de correção6")
  })

  it("mostra só as categorias OWASP dos pendentes, com o nome", async () => {
    respond()

    renderAt("/projects/p1")

    const owasp = await screen.findByRole("list", {
      name: "Categorias OWASP dos pendentes",
    })
    await vi.waitFor(() =>
      expect(itemsOf(owasp)).toEqual(["A03:2021 · Injeção3"]),
    )
    expect(within(owasp).getByRole("link")).toHaveAttribute(
      "href",
      "/projects/p1/findings?status=OPEN%2CIN_PROGRESS&owasp=A03%3A2021",
    )
    expect(
      screen.queryByRole("button", { name: "Todos os achados" }),
    ).not.toBeInTheDocument()
  })

  it("mostra só o código quando o catálogo falha, sem alerta", async () => {
    respond({ catalog: () => json({ error: "Sem permissão" }, 403) })

    renderAt("/projects/p1")

    const owasp = await screen.findByRole("list", {
      name: "Categorias OWASP dos pendentes",
    })
    expect(itemsOf(owasp)).toEqual(["A03:20213"])
    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("avisa quando nenhum pendente tem categoria OWASP", async () => {
    respond({ stats: () => json({ ...stats, openByOwasp: [] }) })

    renderAt("/projects/p1")

    expect(
      await screen.findByText("Nenhum achado pendente com categoria OWASP."),
    ).toBeInTheDocument()
  })

  it("mostra o erro dos números e permite tentar de novo", async () => {
    respond({ stats: () => json({ error: "Dados inválidos" }, 400) })
    renderAt("/projects/p1")
    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Dados inválidos",
    )

    respond()
    await userEvent.click(
      screen.getByRole("button", { name: "Tentar de novo" }),
    )

    expect(
      await screen.findByRole("list", { name: "Indicadores" }),
    ).toBeInTheDocument()
  })
})

describe("prioridades do resumo automático", () => {
  it("lista os achados prioritários com todas as condições de cada um", async () => {
    respond()

    renderAt("/projects/p1")

    const list = await screen.findByRole("list", {
      name: "Achados prioritários",
    })
    expect(itemsOf(list)).toEqual([
      "1Injeção de SQL no loginCríticaEm correçãoVencidoParado há 30+ diasResponsável: Bruno Lima",
      "2Cookie sem SecureAltaAbertoSem responsável",
    ])
    expect(
      within(list).getByRole("link", { name: "Injeção de SQL no login" }),
    ).toHaveAttribute("href", "/projects/p1/findings/f1")
    expect(
      screen.getByRole("link", { name: /Ver todos os pendentes/ }),
    ).toHaveAttribute("href", "/projects/p1/findings?status=OPEN%2CIN_PROGRESS")
  })

  it("mostra os pontos de atenção, a data e o texto completo recolhido", async () => {
    respond()

    renderAt("/projects/p1")

    const highlights = await screen.findByRole("list", {
      name: "Pontos de atenção",
    })
    expect(itemsOf(highlights)).toEqual([
      "3 de 6 pendentes são de severidade crítica ou alta.",
      "1 achado corrigido aguarda verificação.",
    ])
    expect(
      within(highlights).getByRole("link", {
        name: "1 achado corrigido aguarda verificação.",
      }),
    ).toHaveAttribute("href", "/projects/p1/findings?status=FIXED")
    expect(screen.getByText("Gerado em 26/11/2026")).toBeInTheDocument()
    expect(screen.getByText("Ver o resumo em texto")).toBeInTheDocument()
    expect(screen.getByText(/Para tratar primeiro:/)).toHaveClass(
      "whitespace-pre-line",
    )
  })

  it("mostra o texto do resumo como texto, sem interpretar HTML", async () => {
    respond({
      summary: () =>
        json({ ...summary, text: "O projeto <b>Portal</b> tem 1 achado." }),
    })

    renderAt("/projects/p1")

    expect(
      await screen.findByText("O projeto <b>Portal</b> tem 1 achado."),
    ).toBeInTheDocument()
    expect(document.querySelector("b")).toBeNull()
  })

  it("sem pendentes, diz que não há o que tratar primeiro", async () => {
    respond({
      summary: () => json({ ...summary, priorities: [], highlights: [] }),
    })

    renderAt("/projects/p1")

    expect(
      await screen.findByText(
        "Nenhum achado pendente: não há o que tratar primeiro agora.",
      ),
    ).toBeInTheDocument()
    expect(
      screen.getByText("Nenhum ponto de atenção além dos indicadores."),
    ).toBeInTheDocument()
  })

  it("mostra o erro do resumo e permite tentar de novo", async () => {
    respond({
      summary: () => json({ error: "O projeto tem achados demais" }, 422),
    })
    renderAt("/projects/p1")
    const alerts = await screen.findAllByRole("alert")
    expect(alerts[0]).toHaveTextContent("O projeto tem achados demais")

    respond()
    await userEvent.click(
      screen.getAllByRole("button", { name: "Tentar de novo" })[0]!,
    )

    expect(
      await screen.findByRole("list", { name: "Achados prioritários" }),
    ).toBeInTheDocument()
  })
})
