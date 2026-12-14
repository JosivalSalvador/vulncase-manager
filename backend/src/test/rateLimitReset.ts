import { createClient } from "redis"

import { getTestRedisUrl } from "./testEnv.js"

// Apaga os contadores do limite de tentativas no Redis de teste. Usa um
// cliente só para isto, para funcionar antes de a API de teste conectar.
export async function resetRateLimits(): Promise<void> {
  const client = createClient({ url: getTestRedisUrl() })
  await client.connect()

  try {
    const keys: string[] = await client.keys("vulncase:rl:*")
    if (keys.length > 0) {
      await client.del(keys)
    }
  } finally {
    await client.close()
  }
}
