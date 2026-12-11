import { Router, type Request, type Response } from "express"

import { checkReadiness } from "../lib/readiness.js"
import { generateCsrfToken } from "../middlewares/csrf.js"
import authRouter from "../resources/auth/auth.router.js"
import catalogRouter from "../resources/catalog/catalog.router.js"
import projectsRouter from "../resources/projects/projects.router.js"
import { overallStatsRouter } from "../resources/stats/stats.router.js"
import usersRouter from "../resources/users/users.router.js"

export const routes: Router = Router()

routes.get("/health", (_req: Request, res: Response): void => {
  res.json({ status: "ok" })
})

// Pronta para receber tráfego: o MySQL e o Redis respondem. É o que o health
// check do Render e do Docker consulta. A resposta não diz qual dependência
// caiu (a rota é pública); o motivo vai para o log.
routes.get("/ready", async (_req: Request, res: Response): Promise<void> => {
  const failed: string[] = await checkReadiness()

  if (failed.length > 0) {
    res.status(503).json({ status: "unavailable" })
    return
  }

  res.json({ status: "ready" })
})

routes.get("/csrf-token", (req: Request, res: Response): void => {
  res.json({ csrfToken: generateCsrfToken(req, res) })
})

routes.use("/auth", authRouter)
routes.use("/projects", projectsRouter)
routes.use("/stats", overallStatsRouter)
routes.use("/catalog", catalogRouter)
routes.use("/users", usersRouter)
