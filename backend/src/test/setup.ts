import { tmpdir } from "node:os"
import path from "node:path"

import { beforeAll, vi } from "vitest"

import { resetRateLimits } from "./rateLimitReset.js"
import { getTestDatabaseUrl, getTestRedisUrl } from "./testEnv.js"

// O morgan escreveria uma linha por requisição no meio da saída dos testes.
vi.mock("morgan", () => ({
  default:
    (): ((req: unknown, res: unknown, next: () => void) => void) =>
    (_req, _res, next): void => {
      next()
    },
}))

// Estas variáveis são lidas por src/utils/getEnv.ts quando o app é importado.
process.env["NODE_ENV"] = "test"
process.env["DATABASE_URL"] = getTestDatabaseUrl()
process.env["REDIS_URL"] = getTestRedisUrl()
process.env["COOKIE_SECURE"] = "false"
// As evidências enviadas nos testes vão para uma pasta temporária, longe da
// pasta "uploads" do desenvolvimento.
process.env["UPLOAD_DIR"] = path.join(tmpdir(), "vulncase-test-uploads")

// O limite de tentativas guarda a contagem no Redis, e o Redis é o mesmo para
// todos os arquivos de teste (e para as execuções seguintes). Sem isto, os 10
// cadastros que um arquivo gasta valeriam contra o arquivo seguinte. Aqui cada
// arquivo começa com os contadores zerados, como uma API recém-iniciada.
beforeAll(resetRateLimits)
