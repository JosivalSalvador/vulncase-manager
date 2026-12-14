import { prisma } from "./prisma.js"
import { redis } from "./redis.js"

export interface Dependency {
  name: string
  check: () => PromiseLike<unknown>
}

// Quanto tempo cada dependência tem para responder. Um MySQL travado não pode
// deixar o /ready pendurado: o health check do Render e do Docker desiste e
// derruba o container.
export const READINESS_TIMEOUT_MS = 2000

const dependencies: Dependency[] = [
  { name: "MySQL", check: () => prisma.$queryRaw`SELECT 1` },
  { name: "Redis", check: () => redis.ping() },
]

async function responds(
  dependency: Dependency,
  timeoutMs: number,
): Promise<boolean> {
  let timer: NodeJS.Timeout | undefined
  const timeout: Promise<never> = new Promise<never>((_resolve, reject) => {
    timer = setTimeout((): void => {
      reject(new Error("tempo esgotado"))
    }, timeoutMs)
  })

  try {
    await Promise.race([dependency.check(), timeout])
    return true
  } catch (error) {
    const reason: string =
      error instanceof Error ? error.message : String(error)
    console.error(`${dependency.name} não respondeu ao /ready: ${reason}`)
    return false
  } finally {
    clearTimeout(timer)
  }
}

// Devolve o nome das dependências que NÃO responderam. Lista vazia = pronta.
export async function checkReadiness(
  deps: Dependency[] = dependencies,
  timeoutMs: number = READINESS_TIMEOUT_MS,
): Promise<string[]> {
  const results: { name: string; ok: boolean }[] = await Promise.all(
    deps.map(async (dependency: Dependency) => ({
      name: dependency.name,
      ok: await responds(dependency, timeoutMs),
    })),
  )

  return results.filter((result) => !result.ok).map((result) => result.name)
}
