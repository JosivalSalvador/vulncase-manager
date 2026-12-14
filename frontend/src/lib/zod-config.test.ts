import { z } from "zod"
import { describe, expect, it } from "vitest"

import "./zod-config"

describe("configuração do zod", () => {
  it("desliga o atalho que usa `new Function`, para a CSP não registrar violação", () => {
    expect(z.core.globalConfig.jitless).toBe(true)
  })

  it("a validação continua funcionando sem o atalho", () => {
    const schema = z.object({ email: z.email({ error: "E-mail inválido" }) })

    expect(schema.safeParse({ email: "ana@vulncase.test" }).success).toBe(true)
    expect(schema.safeParse({ email: "ana" }).error?.issues[0]?.message).toBe(
      "E-mail inválido",
    )
  })
})
