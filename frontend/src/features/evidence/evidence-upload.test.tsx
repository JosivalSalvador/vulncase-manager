import { QueryClient, QueryClientProvider } from "@tanstack/react-query"
import { render, screen } from "@testing-library/react"
import userEvent from "@testing-library/user-event"
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest"

import type { User } from "@/features/auth/types"
import type { Project } from "@/features/projects/types"
import { resetCsrfToken } from "@/lib/api"

import { EvidenceList } from "./evidence-list"
import { MAX_EVIDENCE_BYTES } from "./labels"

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

const project: Project = {
  id: "p1",
  name: "Portal do Aluno",
  description: null,
  ownerId: "1",
  createdAt: "2026-11-20T12:00:00.000Z",
  updatedAt: "2026-11-20T12:00:00.000Z",
}

const ana = { id: "1", fullname: "Ana Ribeiro" }

function evidence(id: string, originalName: string) {
  return {
    id,
    originalName,
    mimeType: "text/plain",
    size: 223,
    createdAt: "2026-11-21T12:00:00.000Z",
    uploadedBy: ana,
  }
}

function userOf(role: User["role"]): User {
  return { id: "1", email: "a@a.com", fullname: "Ana", role }
}

// O POST guarda o arquivo na lista, como o back faria. "uploadResponse"
// troca a resposta do POST (para simular uma recusa do back).
function setup({
  items = [evidence("e1", "requisicao-sqli-login.txt")],
  role = "ANALYST",
  uploadResponse,
}: {
  items?: ReturnType<typeof evidence>[]
  role?: User["role"]
  uploadResponse?: Response
} = {}) {
  const current = [...items]

  fetchMock.mockImplementation((input, init) => {
    const { pathname } = new URL(input as string)

    if (pathname === "/csrf-token") {
      return Promise.resolve(json({ csrfToken: "t" }))
    }
    if (init?.method === "POST") {
      if (uploadResponse) return Promise.resolve(uploadResponse)
      const file = (init.body as FormData).get("file") as File
      const created = evidence(`e${current.length + 1}`, file.name)
      current.push(created)
      return Promise.resolve(json(created, 201))
    }

    return Promise.resolve(json({ data: current }))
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
        user={userOf(role)}
        project={project}
      />
    </QueryClientProvider>,
  )

  return userEvent.setup()
}

function posts() {
  return fetchMock.mock.calls.filter(([, init]) => init?.method === "POST")
}

function textFile(name: string, content = "GET /admin HTTP/1.1") {
  return new File([content], name, { type: "text/plain" })
}

describe("enviar evidência", () => {
  it("analista vê o botão e os tipos aceitos", async () => {
    setup()

    const button = await screen.findByRole("button", {
      name: "Enviar evidência",
    })
    expect(button).toBeEnabled()
    expect(button).toHaveAccessibleDescription(
      "PNG, JPG, WEBP, GIF, PDF ou texto puro, até 5 MB.",
    )
  })

  it("leitor não vê o botão", async () => {
    setup({ role: "VIEWER" })

    expect(await screen.findByText("requisicao-sqli-login.txt")).toBeVisible()
    expect(
      screen.queryByRole("button", { name: "Enviar evidência" }),
    ).not.toBeInTheDocument()
  })

  it("envia o arquivo escolhido, põe na lista e avisa", async () => {
    const user = setup()
    await screen.findByRole("button", { name: "Enviar evidência" })

    await user.upload(
      screen.getByLabelText("Arquivo da evidência"),
      textFile("nota.txt"),
    )

    expect(await screen.findByRole("status")).toHaveTextContent(
      "“nota.txt” enviada.",
    )
    expect(screen.getAllByRole("listitem")).toHaveLength(2)
    expect(screen.getByText("2 de 10")).toBeVisible()

    expect(posts()).toHaveLength(1)
    const [url, init] = posts()[0] ?? []
    expect(new URL(String(url)).pathname).toBe(
      "/projects/p1/findings/f1/evidence",
    )
    expect(((init?.body as FormData).get("file") as File).name).toBe("nota.txt")
  })

  it("arquivo vazio nem chega ao back", async () => {
    const user = setup()
    await screen.findByRole("button", { name: "Enviar evidência" })

    await user.upload(
      screen.getByLabelText("Arquivo da evidência"),
      textFile("vazio.txt", ""),
    )

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "O arquivo está vazio.",
    )
    expect(posts()).toHaveLength(0)
  })

  it("arquivo acima de 5 MB nem chega ao back", async () => {
    const user = setup()
    await screen.findByRole("button", { name: "Enviar evidência" })
    const big = textFile("captura.txt")
    Object.defineProperty(big, "size", { value: MAX_EVIDENCE_BYTES + 1 })

    await user.upload(screen.getByLabelText("Arquivo da evidência"), big)

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Arquivo grande demais (limite: 5 MB).",
    )
    expect(posts()).toHaveLength(0)
  })

  it("mostra a recusa do back, como o tipo não permitido", async () => {
    const user = setup({
      uploadResponse: json(
        {
          error:
            "Tipo de arquivo não permitido. Use PNG, JPG, WEBP, GIF, PDF ou texto puro",
        },
        415,
      ),
    })
    await screen.findByRole("button", { name: "Enviar evidência" })

    await user.upload(
      screen.getByLabelText("Arquivo da evidência"),
      new File(["MZ"], "programa.png", { type: "image/png" }),
    )

    expect(await screen.findByRole("alert")).toHaveTextContent(
      "Tipo de arquivo não permitido",
    )
    expect(screen.getAllByRole("listitem")).toHaveLength(1)
  })

  it("com 10 evidências o botão fica desativado e explica por quê", async () => {
    setup({
      items: Array.from({ length: 10 }, (_, index) =>
        evidence(`e${index + 1}`, `arquivo-${index + 1}.txt`),
      ),
    })

    const button = await screen.findByRole("button", {
      name: "Enviar evidência",
    })
    expect(button).toBeDisabled()
    expect(button).toHaveAccessibleDescription(
      "Limite de 10 evidências por achado. Exclua uma para enviar outra.",
    )
    expect(screen.getByText("10 de 10")).toBeVisible()
  })
})
