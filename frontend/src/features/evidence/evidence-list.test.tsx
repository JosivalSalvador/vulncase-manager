import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen, waitFor, within } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { User } from "@/features/auth/types"
import type { Project } from "@/features/projects/types"
import { resetCsrfToken } from "@/lib/api"

import { EvidenceList } from "./evidence-list"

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

const basePath = "/projects/p1/findings/f1/evidence"

// Dona do projeto: Ana (usuário "1").
const project: Project = {
  id: "p1",
  name: "Portal do Aluno",
  description: null,
  ownerId: "1",
  createdAt: "2026-11-20T12:00:00.000Z",
  updatedAt: "2026-11-20T12:00:00.000Z",
}

const ana = { id: "1", fullname: "Ana Ribeiro" }
const bruno = { id: "2", fullname: "Bruno Tavares" }

const fromAna = {
  id: "e1",
  originalName: "requisicao-sqli-login.txt",
  mimeType: "text/plain",
  size: 312,
  createdAt: "2026-11-21T12:00:00.000Z",
  uploadedBy: ana,
}

const fromBruno = {
  id: "e2",
  originalName: "print-erro.png",
  mimeType: "image/png",
  size: 1536,
  createdAt: "2026-11-22T12:00:00.000Z",
  uploadedBy: bruno,
}

function userOf(role: User["role"], id: string): User {
  return { id, email: "a@a.com", fullname: "Fulano", role }
}

// A lista é guardada aqui, e o DELETE tira o item dela, como o back faria.
// "deleteResponse" troca a resposta do DELETE (para simular um erro).
function setup({
  items = [fromAna, fromBruno],
  user = userOf("ANALYST", "1"),
  listResponse,
  deleteResponse,
}: {
  items?: unknown[]
  user?: User
  listResponse?: Response
  deleteResponse?: Response
} = {}) {
  let current = [...(items as { id: string }[])]

  fetchMock.mockImplementation((input, init) => {
    const { pathname } = new URL(input as string)

    if (pathname === "/csrf-token") {
      return Promise.resolve(json({ csrfToken: "t" }))
    }
    if (init?.method === "DELETE") {
      if (deleteResponse) return Promise.resolve(deleteResponse)
      current = current.filter((item) => `${basePath}/${item.id}` !== pathname)
      return Promise.resolve(new Response(null, { status: 204 }))
    }

    return Promise.resolve(listResponse ?? json({ data: current }))
  })

  render(
    <QueryClientProvider
      client={
        new QueryClient({ defaultOptions: { queries: { retry: false } } })
      }
    >
      <EvidenceList
        projectId="p1"
        findingId="f1"
        user={user}
        project={project}
      />
    </QueryClientProvider>,
  )

  return userEvent.setup()
}

describe("EvidenceList", () => {
  it("lista nome, tipo, tamanho, quem enviou e o link de download", async () => {
    setup()

    const items = await screen.findAllByRole("listitem")

    expect(items).toHaveLength(2)
    expect(items[0]).toHaveTextContent("requisicao-sqli-login.txt")
    expect(items[0]).toHaveTextContent(/Texto · 312 B · por Ana Ribeiro/)
    expect(items[1]).toHaveTextContent("print-erro.png")
    expect(items[1]).toHaveTextContent(/PNG · 1,5 KB · por Bruno Tavares/)
    expect(screen.getByText("2 de 10")).toBeVisible()

    const link = screen.getByRole("link", {
      name: "Baixar requisicao-sqli-login.txt",
    })
    expect(link).toHaveAttribute(
      "href",
      `http://api.test${basePath}/e1/download`,
    )
    expect(link).toHaveAttribute("target", "_blank")
  })

  it("analista que não é dono só exclui o que ele mesmo enviou", async () => {
    setup({ user: userOf("ANALYST", "2") })

    expect(
      await screen.findByRole("button", { name: "Excluir print-erro.png" }),
    ).toBeVisible()
    expect(
      screen.queryByRole("button", {
        name: "Excluir requisicao-sqli-login.txt",
      }),
    ).not.toBeInTheDocument()
  })

  it("leitor baixa, mas não exclui nada", async () => {
    setup({ user: userOf("VIEWER", "3") })

    expect(
      await screen.findByRole("link", { name: "Baixar print-erro.png" }),
    ).toBeVisible()
    expect(
      screen.queryByRole("button", { name: /^Excluir/ }),
    ).not.toBeInTheDocument()
  })

  it("diz quando o achado não tem evidências", async () => {
    setup({ items: [] })

    expect(await screen.findByText("Nenhuma evidência enviada.")).toBeVisible()
    expect(screen.getByText("0 de 10")).toBeVisible()
  })

  it("mostra o erro do servidor", async () => {
    setup({ listResponse: json({ error: "Achado não encontrado" }, 404) })

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Achado não encontrado",
    )
  })

  it("excluir confirma, apaga e tira o item da lista", async () => {
    const user = setup()

    await user.click(
      await screen.findByRole("button", {
        name: "Excluir requisicao-sqli-login.txt",
      }),
    )
    const dialog = within(await screen.findByRole("alertdialog"))
    expect(
      dialog.getByText(/“requisicao-sqli-login.txt” será excluída/),
    ).toBeVisible()

    await user.click(dialog.getByRole("button", { name: "Excluir" }))

    await waitFor(() =>
      expect(screen.queryByRole("alertdialog")).not.toBeInTheDocument(),
    )
    expect(screen.getAllByRole("listitem")).toHaveLength(1)
    expect(screen.queryByText("requisicao-sqli-login.txt")).toBeNull()
    expect(screen.getByText("1 de 10")).toBeVisible()

    const deleteCall = fetchMock.mock.calls.find(
      ([, init]) => init?.method === "DELETE",
    )
    expect(new URL(String(deleteCall?.[0])).pathname).toBe(`${basePath}/e1`)
    expect(new Headers(deleteCall?.[1]?.headers).get("X-CSRF-Token")).toBe("t")
  })

  it("se o back recusa, o diálogo fica aberto com a mensagem", async () => {
    const user = setup({
      deleteResponse: json(
        {
          error:
            "Só quem enviou a evidência, o dono do projeto ou um ADMIN pode excluí-la",
        },
        403,
      ),
    })

    await user.click(
      await screen.findByRole("button", { name: "Excluir print-erro.png" }),
    )
    const dialog = within(await screen.findByRole("alertdialog"))
    await user.click(dialog.getByRole("button", { name: "Excluir" }))

    expect(await dialog.findByRole("alert")).toHaveTextContent(
      "Só quem enviou a evidência",
    )
    expect(screen.getByRole("alertdialog")).toBeVisible()
  })
})
