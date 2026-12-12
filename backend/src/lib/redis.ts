import { createClient } from "redis"

import { env } from "../utils/getEnv.js"

export const redis = createClient({ url: env.REDIS_URL })

redis.on("error", (error: unknown): void => {
  console.error("Erro no Redis:", error)
})

// Envia um comando cru ao Redis (o limite de tentativas usa isto para rodar
// seus scripts). O app é importado antes de o main.ts chamar redis.connect(),
// e o limite já manda carregar os scripts nesse instante. Com o cliente ainda
// fechado, o comando seria recusado ("The client is closed") e o
// express-rate-limit imprimiria um erro a cada partida. Por isso este envio
// espera a conexão em vez de falhar.
export async function sendCommand(args: string[]): Promise<unknown> {
  if (!redis.isOpen) {
    await new Promise<void>((resolve): void => {
      redis.once("connect", resolve)
    })
  }

  return redis.sendCommand(args)
}
