import { app } from "./app.js"
import { prisma } from "./lib/prisma.js"
import { redis } from "./lib/redis.js"
import { createShutdown } from "./lib/shutdown.js"
import { env } from "./utils/getEnv.js"

await redis.connect()

const server = app.listen(env.PORT, (error?: Error): void => {
  if (error) {
    throw error
  }

  console.log(`VulnCase API rodando em http://localhost:${env.PORT}`)
})

// O Docker e o Render mandam SIGTERM a cada parada ou deploy; Ctrl+C manda
// SIGINT. Com "once", um segundo sinal volta ao comportamento padrão do Node
// e mata o processo na hora, para quem não quiser esperar.
const shutdown = createShutdown({
  server,
  closers: [
    { name: "Redis", close: (): Promise<void> => redis.close() },
    { name: "Prisma", close: (): Promise<void> => prisma.$disconnect() },
  ],
})

for (const signal of ["SIGTERM", "SIGINT"] as const) {
  process.once(signal, (): void => {
    void shutdown(signal)
  })
}
