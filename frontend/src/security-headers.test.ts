import { describe, expect, it } from "vitest"

import indexHtml from "../index.html?raw"
import vercel from "../vercel.json"

// O vercel.json é configuração, mas ele decide a segurança do front em
// produção. Estes testes travam o que o README promete.

type Header = { key: string; value: string }

const allRoutes = vercel.headers.find((rule) => rule.source === "/(.*)")

function headerValue(key: string): string | undefined {
  return (allRoutes?.headers as Header[]).find((header) => header.key === key)
    ?.value
}

// "script-src 'self'; img-src 'self' data:" vira { "script-src": ["'self'"], ... }
function parseCsp(csp: string): Record<string, string[]> {
  return Object.fromEntries(
    csp
      .split(";")
      .map((directive) => directive.trim().split(/\s+/))
      .filter(([name]) => name)
      .map(([name, ...sources]) => [name, sources]),
  )
}

const csp = parseCsp(headerValue("Content-Security-Policy") ?? "")

describe("cabeçalhos de segurança do vercel.json", () => {
  it("vão em todas as rotas", () => {
    expect(allRoutes).toBeDefined()
    expect(headerValue("X-Content-Type-Options")).toBe("nosniff")
    expect(headerValue("Referrer-Policy")).toBe(
      "strict-origin-when-cross-origin",
    )
    expect(headerValue("X-Frame-Options")).toBe("DENY")
    expect(headerValue("Permissions-Policy")).toBe(
      "camera=(), microphone=(), geolocation=()",
    )
  })

  it("a CSP não aceita script inline nem eval", () => {
    expect(csp["script-src"]).toEqual(["'self'"])
    expect(JSON.stringify(csp)).not.toContain("unsafe-")
  })

  it("a CSP só deixa o próprio front e a API na rede", () => {
    expect(csp["default-src"]).toEqual(["'self'"])

    const [self, api, ...others] = csp["connect-src"] ?? []
    expect(self).toBe("'self'")
    expect(api).toMatch(/^https:\/\/[a-z0-9.-]+$/)
    expect(others).toEqual([])

    expect(JSON.stringify(csp)).not.toContain("*")
  })

  it("a CSP bloqueia plugins, iframes e o uso do site dentro de iframes", () => {
    expect(csp["object-src"]).toEqual(["'none'"])
    expect(csp["frame-src"]).toEqual(["'none'"])
    expect(csp["frame-ancestors"]).toEqual(["'none'"])
    expect(csp["base-uri"]).toEqual(["'self'"])
    expect(csp["form-action"]).toEqual(["'self'"])
  })
})

describe("fallback das rotas do vercel.json", () => {
  const rewrite = vercel.rewrites[0]
  const matches = (path: string) =>
    new RegExp(`^${rewrite?.source}$`).test(path)

  it("manda as rotas do React Router para o index.html", () => {
    expect(rewrite?.destination).toBe("/index.html")

    for (const path of [
      "/",
      "/login",
      "/admin/users",
      "/projects/p1/findings/f1",
    ]) {
      expect(matches(path)).toBe(true)
    }
  })

  it("não engole os assets: um arquivo que sumiu dá 404, não HTML", () => {
    expect(matches("/assets/index-abc123.js")).toBe(false)
  })
})

describe("index.html", () => {
  it("não tem script nem estilo inline, que a CSP bloquearia", () => {
    const scripts = indexHtml.match(/<script\b[^>]*>/gi) ?? []

    expect(scripts.length).toBeGreaterThan(0)
    for (const script of scripts) expect(script).toMatch(/\bsrc="/i)

    expect(indexHtml).not.toMatch(/<style\b/i)
    expect(indexHtml).not.toMatch(/\son[a-z]+\s*=/i)
    expect(indexHtml).not.toMatch(/\sstyle\s*=/i)
  })
})
