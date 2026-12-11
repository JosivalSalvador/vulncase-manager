import { describe, expect, it } from "vitest"

import { parseTrustProxy } from "./getEnv.js"

describe("parseTrustProxy", (): void => {
  it("aceita números inteiros", (): void => {
    expect(parseTrustProxy("0")).toBe(0)
    expect(parseTrustProxy("1")).toBe(1)
    expect(parseTrustProxy(" 2 ")).toBe(2)
  })

  it.each(["true", "false", "-1", "1.5", "um", "", "1,2"])(
    "recusa %j: só um número inteiro vale",
    (input: string): void => {
      expect(() => parseTrustProxy(input)).toThrow("número inteiro")
    },
  )
})
