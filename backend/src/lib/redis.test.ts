import { afterEach, describe, expect, it, vi } from "vitest"

import { redis, sendCommand } from "./redis.js"

describe("sendCommand", (): void => {
  afterEach((): void => {
    vi.restoreAllMocks()
  })

  it("envia na hora quando o cliente já está conectado", async (): Promise<void> => {
    vi.spyOn(redis, "isOpen", "get").mockReturnValue(true)
    const send = vi.spyOn(redis, "sendCommand").mockResolvedValue("PONG")

    expect(await sendCommand(["PING"])).toBe("PONG")
    expect(send).toHaveBeenCalledExactlyOnceWith(["PING"])
  })

  it("espera a conexão em vez de falhar com o cliente fechado", async (): Promise<void> => {
    vi.spyOn(redis, "isOpen", "get").mockReturnValue(false)
    const send = vi.spyOn(redis, "sendCommand").mockResolvedValue("PONG")

    const pending: Promise<unknown> = sendCommand(["PING"])
    await new Promise<void>((resolve): void => {
      setTimeout(resolve, 20)
    })
    expect(send).not.toHaveBeenCalled()

    redis.emit("connect")

    expect(await pending).toBe("PONG")
    expect(send).toHaveBeenCalledExactlyOnceWith(["PING"])
  })
})
