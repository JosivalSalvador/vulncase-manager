import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import { resetCsrfToken } from "@/lib/api"

import { FindingStatusControl } from "./finding-status-control"
import type { FindingStatus } from "./labels"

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

// O token CSRF sempre vem; o resto das requisições (o PATCH) recebe "patch".
function setup(status: FindingStatus, patch: Response = json({ id: "f1" })) {
  fetchMock.mockImplementation((input) =>
    Promise.resolve(
      new URL(input as string).pathname === "/csrf-token"
        ? json({ csrfToken: "t" })
        : patch,
    ),
  )

  render(
    <QueryClientProvider client={new QueryClient()}>
      <FindingStatusControl projectId="p1" finding={{ id: "f1", status }} />
    </QueryClientProvider>,
  )

  return userEvent.setup()
}

function patches() {
  return fetchMock.mock.calls.filter(([, init]) => init?.method === "PATCH")
}

function optionLabels() {
  return screen.getAllByRole("option").map((option) => option.textContent)
}

describe("FindingStatusControl", () => {
  it("oferece só as mudanças que valem para o status de agora", () => {
    setup("FIXED")

    expect(optionLabels()).toEqual([
      "Escolha…",
      "Verificado",
      "Em correção",
      "Aberto",
    ])
  })

  it("de verificado, só dá para reabrir", () => {
    setup("VERIFIED")

    expect(optionLabels()).toEqual(["Escolha…", "Aberto"])
  })

  it("o botão só habilita depois de escolher o status", async () => {
    const user = setup("OPEN")
    const button = screen.getByRole("button", { name: "Mudar status" })

    expect(button).toBeDisabled()

    await user.selectOptions(
      screen.getByLabelText("Novo status"),
      "IN_PROGRESS",
    )

    expect(button).toBeEnabled()
  })

  it("manda o novo status para a rota própria e limpa a escolha", async () => {
    const user = setup("IN_PROGRESS")
    const select = screen.getByLabelText("Novo status")

    await user.selectOptions(select, "FIXED")
    await user.click(screen.getByRole("button", { name: "Mudar status" }))

    await waitFor(() => expect(select).toHaveValue(""))
    expect(patches()).toHaveLength(1)
    expect(new URL(String(patches()[0]?.[0])).pathname).toBe(
      "/projects/p1/findings/f1/status",
    )
    expect(JSON.parse(String(patches()[0]?.[1]?.body))).toEqual({
      status: "FIXED",
    })
  })

  it("mostra o erro do servidor e deixa tentar de novo", async () => {
    const message = "O status do achado mudou enquanto você editava"
    const user = setup("IN_PROGRESS", json({ error: message }, 409))
    const select = screen.getByLabelText("Novo status")

    await user.selectOptions(select, "FIXED")
    await user.click(screen.getByRole("button", { name: "Mudar status" }))

    expect(await screen.findByRole("alert")).toHaveTextContent(message)
    expect(screen.getByRole("button", { name: "Mudar status" })).toBeEnabled()

    // Escolher outro status limpa o aviso.
    await user.selectOptions(select, "OPEN")

    expect(screen.queryByRole("alert")).not.toBeInTheDocument()
  })

  it("só mostra a justificativa depois de escolher o status", async () => {
    const user = setup("IN_PROGRESS")

    expect(screen.queryByLabelText(/Justificativa/)).not.toBeInTheDocument()

    await user.selectOptions(screen.getByLabelText("Novo status"), "FIXED")

    // No caminho normal da correção, ela é opcional.
    expect(screen.getByLabelText("Justificativa (opcional)")).not.toBeRequired()
  })

  it("aceitar o risco sem justificativa não chama a API", async () => {
    const user = setup("OPEN")

    await user.selectOptions(
      screen.getByLabelText("Novo status"),
      "ACCEPTED_RISK",
    )
    expect(screen.getByLabelText("Justificativa")).toBeRequired()
    expect(
      screen.getByText(/Obrigatória ao aceitar o risco/),
    ).toBeInTheDocument()

    await user.click(screen.getByRole("button", { name: "Mudar status" }))

    expect(
      screen.getByText("Explique o motivo desta mudança."),
    ).toBeInTheDocument()
    expect(patches()).toHaveLength(0)
  })

  it("só espaços ou texto curto demais também não passam", async () => {
    const user = setup("FIXED")

    await user.selectOptions(screen.getByLabelText("Novo status"), "OPEN")
    const note = screen.getByLabelText("Justificativa")

    await user.type(note, "    ")
    await user.click(screen.getByRole("button", { name: "Mudar status" }))
    expect(
      screen.getByText("Explique o motivo desta mudança."),
    ).toBeInTheDocument()

    await user.type(note, "ok")
    expect(
      screen.queryByText("Explique o motivo desta mudança."),
    ).not.toBeInTheDocument()
    await user.click(screen.getByRole("button", { name: "Mudar status" }))
    expect(
      screen.getByText("Escreva pelo menos 5 caracteres."),
    ).toBeInTheDocument()

    expect(patches()).toHaveLength(0)
  })

  it("manda a justificativa, sem os espaços das pontas, e limpa tudo", async () => {
    const user = setup("OPEN")
    const select = screen.getByLabelText("Novo status")

    await user.selectOptions(select, "FALSE_POSITIVE")
    await user.type(
      screen.getByLabelText("Justificativa"),
      "  O proxy reverso já bloqueia.  ",
    )
    await user.click(screen.getByRole("button", { name: "Mudar status" }))

    await waitFor(() => expect(select).toHaveValue(""))
    expect(JSON.parse(String(patches()[0]?.[1]?.body))).toEqual({
      status: "FALSE_POSITIVE",
      note: "O proxy reverso já bloqueia.",
    })
    expect(screen.queryByLabelText(/Justificativa/)).not.toBeInTheDocument()
  })

  it("também manda a justificativa opcional, quando preenchida", async () => {
    const user = setup("OPEN")

    await user.selectOptions(
      screen.getByLabelText("Novo status"),
      "IN_PROGRESS",
    )
    await user.type(
      screen.getByLabelText("Justificativa (opcional)"),
      "Começando pela consulta do login.",
    )
    await user.click(screen.getByRole("button", { name: "Mudar status" }))

    await waitFor(() => expect(patches()).toHaveLength(1))
    expect(JSON.parse(String(patches()[0]?.[1]?.body))).toEqual({
      status: "IN_PROGRESS",
      note: "Começando pela consulta do login.",
    })
  })
})
