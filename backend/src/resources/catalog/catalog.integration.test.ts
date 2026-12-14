import { afterAll, beforeAll, describe, expect, it } from "vitest"

import { app } from "../../app.js"
import { prisma } from "../../lib/prisma.js"
import { redis } from "../../lib/redis.js"
import {
  bodyOf,
  cleanupTestUsers,
  createUser,
  signIn,
  startServer,
  TestClient,
  uniqueEmail,
  type ApiResponse,
  type TestServer,
} from "../../test/helpers.js"

let server: TestServer
let viewer: TestClient

beforeAll(async (): Promise<void> => {
  await redis.connect()
  server = await startServer(app)

  // O catálogo é de leitura: até o papel mais restrito (VIEWER) consegue.
  const viewerUser = await createUser({
    email: uniqueEmail("viewer"),
    role: "VIEWER",
  })
  viewer = await signIn(server.baseUrl, viewerUser.email)
})

afterAll(async (): Promise<void> => {
  await cleanupTestUsers()
  await server.close()
  await redis.quit()
  await prisma.$disconnect()
})

function dataOf(response: ApiResponse): Record<string, unknown>[] {
  return bodyOf(response)["data"] as Record<string, unknown>[]
}

describe("GET /catalog/owasp", (): void => {
  it("sem login dá 401", async (): Promise<void> => {
    const anonymous = new TestClient(server.baseUrl)

    const response = await anonymous.request("GET", "/catalog/owasp")

    expect(response.status).toBe(401)
  })

  it("devolve as duas edições quando nenhuma é pedida", async (): Promise<void> => {
    const response = await viewer.request("GET", "/catalog/owasp")

    expect(response.status).toBe(200)
    expect(dataOf(response)).toHaveLength(20)
  })

  it("filtra pela edição pedida", async (): Promise<void> => {
    const response = await viewer.request("GET", "/catalog/owasp?edition=2025")

    expect(response.status).toBe(200)
    const entries = dataOf(response)
    expect(entries).toHaveLength(10)
    expect(entries.every((entry) => entry["edition"] === "2025")).toBe(true)
  })

  it("recusa uma edição que não existe com 400", async (): Promise<void> => {
    const response = await viewer.request("GET", "/catalog/owasp?edition=1999")

    expect(response.status).toBe(400)
  })
})

describe("GET /catalog/cwe", (): void => {
  it("sem login dá 401", async (): Promise<void> => {
    const anonymous = new TestClient(server.baseUrl)

    const response = await anonymous.request("GET", "/catalog/cwe")

    expect(response.status).toBe(401)
  })

  it("busca pelo nome e pelo código", async (): Promise<void> => {
    const byName = await viewer.request("GET", "/catalog/cwe?search=sql")
    const byCode = await viewer.request("GET", "/catalog/cwe?search=CWE-79")

    expect(byName.status).toBe(200)
    expect(dataOf(byName).map((entry) => entry["code"])).toContain("CWE-89")
    expect(byCode.status).toBe(200)
    expect(dataOf(byCode).map((entry) => entry["code"])).toContain("CWE-79")
  })

  it("recusa uma busca com mais de 100 caracteres com 400", async (): Promise<void> => {
    const response = await viewer.request(
      "GET",
      `/catalog/cwe?search=${"a".repeat(101)}`,
    )

    expect(response.status).toBe(400)
  })
})
