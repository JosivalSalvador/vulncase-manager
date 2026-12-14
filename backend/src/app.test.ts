import { afterEach, describe, expect, it, vi } from "vitest"

// O app lê o TRUST_PROXY quando é importado, então cada caso importa de novo.
async function loadApp(): Promise<{ get: (setting: string) => unknown }> {
  vi.resetModules()
  const { app } = await import("./app.js")
  return app
}

describe("trust proxy", (): void => {
  afterEach((): void => {
    vi.unstubAllEnvs()
  })

  it("fica desligado (0) quando TRUST_PROXY não é definido", async (): Promise<void> => {
    vi.stubEnv("TRUST_PROXY", "")
    delete process.env["TRUST_PROXY"]

    expect((await loadApp()).get("trust proxy")).toBe(0)
  })

  it("confia em um proxy quando TRUST_PROXY=1", async (): Promise<void> => {
    vi.stubEnv("TRUST_PROXY", "1")

    expect((await loadApp()).get("trust proxy")).toBe(1)
  })
})
