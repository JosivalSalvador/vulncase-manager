import type { z } from "zod"

import type {
  archiveFindingSchema,
  changeStatusSchema,
  createFindingSchema,
  duplicatesQuerySchema,
  findingParamsSchema,
  findingStatusSchema,
  listFindingsQuerySchema,
  listHistoryQuerySchema,
  restoreFindingSchema,
  updateFindingSchema,
} from "./findings.schema.js"

export type FindingParams = z.infer<typeof findingParamsSchema>

export type DuplicatesQuery = z.infer<typeof duplicatesQuerySchema>

export type ListFindingsQuery = z.infer<typeof listFindingsQuerySchema>

export type CreateFindingInput = z.infer<typeof createFindingSchema>

export type UpdateFindingInput = z.infer<typeof updateFindingSchema>

export type FindingStatus = z.infer<typeof findingStatusSchema>

export type ChangeStatusInput = z.infer<typeof changeStatusSchema>

export type ListHistoryQuery = z.infer<typeof listHistoryQuerySchema>

export type ArchiveFindingInput = z.infer<typeof archiveFindingSchema>

export type RestoreFindingInput = z.infer<typeof restoreFindingSchema>
