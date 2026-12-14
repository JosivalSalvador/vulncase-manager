import { rateLimit } from "express-rate-limit"
import { RedisStore, type RedisReply } from "rate-limit-redis"

import { sendCommand } from "../lib/redis.js"
import { AppError } from "../utils/AppError.js"

const MENSAGEM = "Muitas tentativas. Tente novamente mais tarde."

// Os contadores ficam no Redis, e não na memória do processo: assim eles não
// zeram quando a API reinicia (um deploy daria 10 tentativas novas a quem já
// estava bloqueado) e valem para todas as cópias da API, se houver mais de uma.
// Cada limite tem o seu prefixo, para um não contar nas tentativas do outro.
function redisStore(prefix: string): RedisStore {
  return new RedisStore({
    prefix,
    sendCommand: (...args: string[]): Promise<RedisReply> =>
      sendCommand(args) as Promise<RedisReply>,
  })
}

export const loginRateLimit = rateLimit({
  windowMs: 15 * 60 * 1000,
  limit: 10,
  skipSuccessfulRequests: true,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  store: redisStore("vulncase:rl:login:"),
  handler: (_req, _res, next): void => {
    next(new AppError(429, MENSAGEM))
  },
})

export const registerRateLimit = rateLimit({
  windowMs: 60 * 60 * 1000,
  limit: 10,
  standardHeaders: "draft-7",
  legacyHeaders: false,
  store: redisStore("vulncase:rl:register:"),
  handler: (_req, _res, next): void => {
    next(new AppError(429, MENSAGEM))
  },
})
