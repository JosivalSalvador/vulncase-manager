import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { app } from "../../app.js"
import { prisma } from "../../lib/prisma.js"
import { redis } from "../../lib/redis.js"
import {
  addMember,
  createFinding,
  createProject,
  errorOf,
} from "../../test/fixtures.js"
import {
  bodyOf,
  cleanupTestUsers,
  createUser,
  signIn,
  startServer,
  uniqueEmail,
  type ApiResponse,
  type TestClient,
  type TestServer,
} from "../../test/helpers.js"

const REASON = "Registro repetido de outro achado."

let server: TestServer
let alice: TestClient
let bruno: TestClient
let dave: TestClient
let admin: TestClient
let brunoId: string
let projectId: string

beforeAll(async (): Promise<void> => {
  await redis.connect()
  server = await startServer(app)

  const aliceUser = await createUser({ email: uniqueEmail("alice") })
  const brunoUser = await createUser({ email: uniqueEmail("bruno") })
  const daveUser = await createUser({ email: uniqueEmail("dave") })
  const adminUser = await createUser({
    email: uniqueEmail("admin"),
    role: "ADMIN",
  })
  brunoId = brunoUser.id
  alice = await signIn(server.baseUrl, aliceUser.email)
  bruno = await signIn(server.baseUrl, brunoUser.email)
  dave = await signIn(server.baseUrl, daveUser.email)
  admin = await signIn(server.baseUrl, adminUser.email)

  // A Alice é dona do projeto; Bruno e Dave são analistas membros dele.
  projectId = await createProject(alice, "Projeto do arquivamento")
  await addMember(alice, projectId, brunoUser.email)
  await addMember(alice, projectId, daveUser.email)
})

afterAll(async (): Promise<void> => {
  await cleanupTestUsers()
  await server.close()
  await redis.quit()
  await prisma.$disconnect()
})

function findingUrl(findingId: string): string {
  return `/projects/${projectId}/findings/${findingId}`
}

function archive(
  client: TestClient,
  findingId: string,
  body: unknown = { reason: REASON },
): Promise<ApiResponse> {
  return client.request("POST", `${findingUrl(findingId)}/archive`, {
    body,
    csrf: true,
  })
}

function restore(
  client: TestClient,
  findingId: string,
  body: unknown = {},
): Promise<ApiResponse> {
  return client.request("POST", `${findingUrl(findingId)}/restore`, {
    body,
    csrf: true,
  })
}

async function listIds(query = ""): Promise<string[]> {
  const response: ApiResponse = await alice.request(
    "GET",
    `/projects/${projectId}/findings${query}`,
  )
  expect(response.status).toBe(200)
  const data = bodyOf(response)["data"] as { id: string }[]
  return data.map((item) => item.id)
}

interface HistoryItem {
  action: string
  fromStatus: string | null
  toStatus: string
  note: string | null
}

async function readHistory(findingId: string): Promise<HistoryItem[]> {
  const response: ApiResponse = await alice.request(
    "GET",
    `${findingUrl(findingId)}/history`,
  )
  expect(response.status).toBe(200)
  return bodyOf(response)["data"] as HistoryItem[]
}

describe("arquivar um achado", (): void => {
  it("quem registrou arquiva com motivo, e o achado guarda quem, quando e por quê", async (): Promise<void> => {
    const findingId = await createFinding(bruno, projectId, {
      title: "Achado que o Bruno arquiva",
    })

    const response: ApiResponse = await archive(bruno, findingId)

    expect(response.status).toBe(200)
    const body = bodyOf(response)
    expect(body["archivedAt"]).toEqual(expect.any(String))
    expect(body["archiveReason"]).toBe(REASON)
    expect(body["archivedBy"]).toEqual({
      id: brunoId,
      fullname: expect.any(String),
    })
    // O status não muda: arquivar não é uma transição.
    expect(body["status"]).toBe("OPEN")
  })

  it("registra o arquivamento no histórico, com o motivo", async (): Promise<void> => {
    const findingId = await createFinding(bruno, projectId)
    await archive(bruno, findingId)

    const history = await readHistory(findingId)

    expect(history.at(-1)).toMatchObject({
      action: "ARCHIVED",
      fromStatus: "OPEN",
      toStatus: "OPEN",
      note: REASON,
    })
    expect(history[0]?.action).toBe("STATUS_CHANGE")
  })

  it("pede o motivo, com pelo menos 5 caracteres", async (): Promise<void> => {
    const findingId = await createFinding(bruno, projectId)

    for (const body of [{}, { reason: "abc" }, { reason: "   " }]) {
      const response: ApiResponse = await archive(bruno, findingId, body)
      expect(response.status, JSON.stringify(body)).toBe(400)
    }

    const saved = await prisma.finding.findUniqueOrThrow({
      where: { id: findingId },
    })
    expect(saved.archivedAt).toBeNull()
  })

  it("não arquiva duas vezes", async (): Promise<void> => {
    const findingId = await createFinding(bruno, projectId)
    await archive(bruno, findingId)

    const again: ApiResponse = await archive(bruno, findingId)

    expect(again.status).toBe(409)
    expect(
      await prisma.statusHistory.count({
        where: { findingId, action: "ARCHIVED" },
      }),
    ).toBe(1)
  })

  it("o dono do projeto e o ADMIN arquivam o achado de outra pessoa", async (): Promise<void> => {
    const forOwner = await createFinding(bruno, projectId)
    const forAdmin = await createFinding(bruno, projectId)

    expect((await archive(alice, forOwner)).status).toBe(200)
    expect((await archive(admin, forAdmin)).status).toBe(200)
  })

  it("outro analista do projeto não arquiva o achado de quem registrou", async (): Promise<void> => {
    const findingId = await createFinding(bruno, projectId)

    const response: ApiResponse = await archive(dave, findingId)

    expect(response.status).toBe(403)
    const saved = await prisma.finding.findUniqueOrThrow({
      where: { id: findingId },
    })
    expect(saved.archivedAt).toBeNull()
  })
})

describe("o achado arquivado", (): void => {
  let archivedId: string
  let activeId: string

  beforeAll(async (): Promise<void> => {
    archivedId = await createFinding(bruno, projectId, {
      title: "SQL Injection arquivado",
    })
    activeId = await createFinding(bruno, projectId, {
      title: "SQL Injection ativo",
    })
    const response: ApiResponse = await archive(bruno, archivedId)
    expect(response.status).toBe(200)
  })

  it("some da lista padrão e aparece só com archived=true", async (): Promise<void> => {
    const active = await listIds()
    const archived = await listIds("?archived=true")

    expect(active).toContain(activeId)
    expect(active).not.toContain(archivedId)
    expect(archived).toContain(archivedId)
    expect(archived).not.toContain(activeId)
  })

  it("continua aberto pelo id, com o histórico", async (): Promise<void> => {
    const response: ApiResponse = await alice.request(
      "GET",
      findingUrl(archivedId),
    )

    expect(response.status).toBe(200)
    expect(bodyOf(response)["archiveReason"]).toBe(REASON)
    expect((await readHistory(archivedId)).length).toBe(2)
  })

  it("não conta nas estatísticas do projeto nem do painel", async (): Promise<void> => {
    const total = await prisma.finding.count({
      where: { projectId, archivedAt: null },
    })

    const project: ApiResponse = await alice.request(
      "GET",
      `/projects/${projectId}/stats`,
    )
    expect(project.status).toBe(200)
    expect(bodyOf(project)["total"]).toBe(total)

    const overall: ApiResponse = await alice.request("GET", "/stats")
    expect(overall.status).toBe(200)
    const totals = bodyOf(overall)["totals"] as Record<string, unknown>
    expect(totals["total"]).toBe(total)
  })

  it("não entra no relatório", async (): Promise<void> => {
    const response: ApiResponse = await alice.request(
      "GET",
      `/projects/${projectId}/report?format=csv`,
    )

    expect(response.status).toBe(200)
    expect(JSON.stringify(response.body)).not.toContain(
      "SQL Injection arquivado",
    )
    expect(JSON.stringify(response.body)).toContain("SQL Injection ativo")
  })

  it("não aparece como possível duplicata", async (): Promise<void> => {
    const response: ApiResponse = await alice.request(
      "GET",
      `/projects/${projectId}/findings/duplicates?title=${encodeURIComponent("SQL Injection arquivado")}`,
    )

    expect(response.status).toBe(200)
    const ids = (bodyOf(response)["data"] as { id: string }[]).map(
      (item) => item.id,
    )
    expect(ids).not.toContain(archivedId)
  })

  it("não aceita edição, mudança de status nem evidência nova", async (): Promise<void> => {
    const calls: [string, string, unknown][] = [
      ["PATCH", findingUrl(archivedId), { title: "Título trocado" }],
      [
        "PATCH",
        `${findingUrl(archivedId)}/status`,
        { status: "IN_PROGRESS" },
      ],
    ]

    for (const [method, path, body] of calls) {
      const response: ApiResponse = await bruno.request(method, path, {
        body,
        csrf: true,
      })
      expect(response.status, `${method} ${path}`).toBe(409)
      expect(errorOf(response)).toMatch(/arquivado/)
    }

    const saved = await prisma.finding.findUniqueOrThrow({
      where: { id: archivedId },
    })
    expect(saved.title).toBe("SQL Injection arquivado")
    expect(saved.status).toBe("OPEN")
  })
})

describe("restaurar um achado", (): void => {
  it("volta para a lista, limpa o arquivamento e registra no histórico", async (): Promise<void> => {
    const findingId = await createFinding(bruno, projectId)
    await archive(bruno, findingId)

    const response: ApiResponse = await restore(bruno, findingId, {
      note: "Não era repetido, afinal.",
    })

    expect(response.status).toBe(200)
    const body = bodyOf(response)
    expect(body["archivedAt"]).toBeNull()
    expect(body["archiveReason"]).toBeNull()
    expect(body["archivedBy"]).toBeNull()
    expect(await listIds()).toContain(findingId)
    expect((await readHistory(findingId)).at(-1)).toMatchObject({
      action: "RESTORED",
      note: "Não era repetido, afinal.",
    })
  })

  it("o comentário é opcional", async (): Promise<void> => {
    const findingId = await createFinding(bruno, projectId)
    await archive(bruno, findingId)

    const response: ApiResponse = await restore(bruno, findingId)

    expect(response.status).toBe(200)
    expect((await readHistory(findingId)).at(-1)).toMatchObject({
      action: "RESTORED",
      note: null,
    })
  })

  it("depois de restaurado, o achado volta a aceitar mudanças", async (): Promise<void> => {
    const findingId = await createFinding(bruno, projectId)
    await archive(bruno, findingId)
    await restore(bruno, findingId)

    const response: ApiResponse = await bruno.request(
      "PATCH",
      `${findingUrl(findingId)}/status`,
      { body: { status: "IN_PROGRESS" }, csrf: true },
    )

    expect(response.status).toBe(200)
  })

  it("um achado ativo não pode ser restaurado", async (): Promise<void> => {
    const findingId = await createFinding(bruno, projectId)

    const response: ApiResponse = await restore(bruno, findingId)

    expect(response.status).toBe(409)
  })

  it("outro analista do projeto não restaura", async (): Promise<void> => {
    const findingId = await createFinding(bruno, projectId)
    await archive(bruno, findingId)

    const response: ApiResponse = await restore(dave, findingId)

    expect(response.status).toBe(403)
  })
})

describe("excluir de vez", (): void => {
  it("só o ADMIN exclui; quem registrou e o dono do projeto recebem 403", async (): Promise<void> => {
    const findingId = await createFinding(bruno, projectId)

    for (const client of [bruno, alice]) {
      const response: ApiResponse = await client.request(
        "DELETE",
        findingUrl(findingId),
        { csrf: true },
      )
      expect(response.status).toBe(403)
      expect(errorOf(response)).toMatch(/arquive/)
    }

    const response: ApiResponse = await admin.request(
      "DELETE",
      findingUrl(findingId),
      { csrf: true },
    )
    expect(response.status).toBe(204)
    expect(await prisma.finding.count({ where: { id: findingId } })).toBe(0)
  })
})
