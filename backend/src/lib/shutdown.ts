import type { Server } from "node:http"

export interface Closer {
  name: string
  close: () => Promise<unknown>
}

export interface ShutdownOptions {
  server: Server
  // Conexões a fechar depois que o servidor parou (Redis, Prisma).
  closers: Closer[]
  // Quanto esperar as requisições em andamento. Menos que os 10 s que o
  // "docker stop" dá antes de matar o processo.
  timeoutMs?: number
  exit?: (code: number) => void
}

// Devolve a função que desliga a API com calma. Ela roda uma vez só: sinais
// repetidos são ignorados.
//
// 1. Para de aceitar conexões novas e espera as requisições em andamento
//    (as conexões ociosas, do keep-alive, são fechadas na hora).
// 2. Se alguma requisição não terminar no prazo, fecha tudo à força.
// 3. Fecha o Redis e o Prisma. Se um falhar, o outro fecha mesmo assim.
// 4. Sai com 0, ou com 1 se algo deu errado no caminho.
export function createShutdown({
  server,
  closers,
  timeoutMs = 8000,
  exit = (code: number): void => process.exit(code),
}: ShutdownOptions): (reason: string) => Promise<void> {
  let started = false

  return async (reason: string): Promise<void> => {
    if (started) {
      return
    }
    started = true

    console.log(`${reason} recebido: encerrando a API...`)
    let failed = false

    const forceTimer: NodeJS.Timeout = setTimeout((): void => {
      failed = true
      console.error(
        `Requisições em andamento não terminaram em ${timeoutMs} ms: fechando as conexões à força.`,
      )
      server.closeAllConnections()
    }, timeoutMs)

    try {
      await new Promise<void>((resolve, reject): void => {
        server.close((error?: Error): void => {
          if (error) {
            reject(error)
            return
          }
          resolve()
        })
      })
    } catch (error) {
      failed = true
      console.error("Erro ao parar o servidor:", error)
    } finally {
      clearTimeout(forceTimer)
    }

    const results: PromiseSettledResult<unknown>[] = await Promise.allSettled(
      closers.map((closer: Closer) => closer.close()),
    )
    results.forEach((result: PromiseSettledResult<unknown>, index: number) => {
      if (result.status === "rejected") {
        failed = true
        console.error(`Erro ao fechar ${closers[index]?.name}:`, result.reason)
      }
    })

    console.log("API encerrada.")
    exit(failed ? 1 : 0)
  }
}
