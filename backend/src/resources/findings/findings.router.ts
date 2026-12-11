import { Router } from "express"

import { requireRole } from "../../middlewares/requireRole.js"
import { validate } from "../../middlewares/validate.js"
import evidenceRouter from "../evidence/evidence.router.js"
import {
  archiveFinding,
  changeFindingStatus,
  createFinding,
  deleteFinding,
  getFinding,
  listFindingHistory,
  listFindings,
  listPossibleDuplicates,
  restoreFinding,
  updateFinding,
} from "./findings.controller.js"
import {
  archiveFindingSchema,
  changeStatusSchema,
  createFindingSchema,
  duplicatesQuerySchema,
  findingParamsSchema,
  listFindingsQuerySchema,
  listHistoryQuerySchema,
  restoreFindingSchema,
  updateFindingSchema,
} from "./findings.schema.js"

// mergeParams: faz este router enxergar o :projectId definido no router pai.
const findingsRouter: Router = Router({ mergeParams: true })

const canWrite = requireRole("ADMIN", "ANALYST")
const params = validate({ params: findingParamsSchema })

findingsRouter.get(
  "/",
  validate({ query: listFindingsQuerySchema }),
  listFindings,
)
findingsRouter.post(
  "/",
  canWrite,
  validate({ body: createFindingSchema }),
  createFinding,
)

// Precisa vir ANTES de "/:findingId", senão "duplicates" seria lido como id.
findingsRouter.get(
  "/duplicates",
  validate({ query: duplicatesQuerySchema }),
  listPossibleDuplicates,
)

findingsRouter.get("/:findingId", params, getFinding)
findingsRouter.patch(
  "/:findingId",
  params,
  canWrite,
  validate({ body: updateFindingSchema }),
  updateFinding,
)
// Excluir apaga o histórico e as evidências; no dia a dia, use o arquivamento.
findingsRouter.delete("/:findingId", params, canWrite, deleteFinding)

findingsRouter.post(
  "/:findingId/archive",
  params,
  canWrite,
  validate({ body: archiveFindingSchema }),
  archiveFinding,
)
findingsRouter.post(
  "/:findingId/restore",
  params,
  canWrite,
  validate({ body: restoreFindingSchema }),
  restoreFinding,
)

findingsRouter.patch(
  "/:findingId/status",
  params,
  canWrite,
  validate({ body: changeStatusSchema }),
  changeFindingStatus,
)
findingsRouter.get(
  "/:findingId/history",
  params,
  validate({ query: listHistoryQuerySchema }),
  listFindingHistory,
)

// Evidências do achado: /projects/:projectId/findings/:findingId/evidence
findingsRouter.use("/:findingId/evidence", params, evidenceRouter)

export default findingsRouter
