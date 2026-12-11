import { describe, expect, it } from "vitest"

import { CLOSED_STATUSES, PENDING_STATUSES } from "./filters"
import { STATUSES } from "./labels"
import {
  PENDING_STAGE_STATUSES,
  RESOLUTION_STAGES,
  stageCount,
} from "./resolution-stages"

describe("etapas da remediação", () => {
  it("cada status está em exatamente uma etapa", () => {
    const all = RESOLUTION_STAGES.flatMap((stage) => stage.statuses)

    expect([...all].sort()).toEqual(STATUSES.map((item) => item.value).sort())
  })

  it("as etapas pendentes são os mesmos status do indicador de pendentes", () => {
    expect(PENDING_STAGE_STATUSES).toEqual(PENDING_STATUSES)
    expect(RESOLUTION_STAGES.at(-1)?.statuses).toEqual(CLOSED_STATUSES)
  })

  it("soma os status de uma etapa", () => {
    const byStatus = {
      OPEN: 2,
      IN_PROGRESS: 1,
      FIXED: 1,
      VERIFIED: 1,
      ACCEPTED_RISK: 2,
      FALSE_POSITIVE: 0,
    }

    expect(
      RESOLUTION_STAGES.map((stage) => stageCount(byStatus, stage)),
    ).toEqual([2, 1, 1, 3])
  })
})
