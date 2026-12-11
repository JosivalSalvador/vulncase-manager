import { describe, expect, it } from "vitest"

import type { FindingStatus } from "../../generated/prisma/enums.js"
import { AppError } from "../../utils/AppError.js"
import {
  allowedTransitions,
  assertNoteGiven,
  noteRequired,
} from "./findings.transitions.js"

// Escrita à mão de propósito: se alguém mudar a regra, este teste falha.
const NEEDS_NOTE: [FindingStatus, FindingStatus][] = [
  ["OPEN", "ACCEPTED_RISK"],
  ["OPEN", "FALSE_POSITIVE"],
  ["IN_PROGRESS", "ACCEPTED_RISK"],
  ["IN_PROGRESS", "FALSE_POSITIVE"],
  ["FIXED", "IN_PROGRESS"],
  ["FIXED", "OPEN"],
  ["VERIFIED", "OPEN"],
  ["ACCEPTED_RISK", "OPEN"],
  ["FALSE_POSITIVE", "OPEN"],
]

const allowedPairs: [FindingStatus, FindingStatus][] = (
  Object.entries(allowedTransitions) as [FindingStatus, FindingStatus[]][]
).flatMap(([from, targets]) =>
  targets.map((to): [FindingStatus, FindingStatus] => [from, to]),
)

function key([from, to]: [FindingStatus, FindingStatus]): string {
  return `${from}→${to}`
}

describe("justificativa na mudança de status", (): void => {
  it("é exigida exatamente nas transições esperadas", (): void => {
    const required = allowedPairs
      .filter(([from, to]) => noteRequired(from, to))
      .map(key)
      .sort()

    expect(required).toEqual(NEEDS_NOTE.map(key).sort())
  })

  it("não é exigida no caminho normal da correção", (): void => {
    expect(noteRequired("OPEN", "IN_PROGRESS")).toBe(false)
    expect(noteRequired("IN_PROGRESS", "FIXED")).toBe(false)
    expect(noteRequired("FIXED", "VERIFIED")).toBe(false)
    expect(noteRequired("IN_PROGRESS", "OPEN")).toBe(false)
  })

  it("sem a justificativa exigida, o erro é 400 e diz a transição", (): void => {
    expect((): void =>
      assertNoteGiven("OPEN", "ACCEPTED_RISK", undefined),
    ).toThrow(AppError)
    expect((): void =>
      assertNoteGiven("OPEN", "ACCEPTED_RISK", undefined),
    ).toThrow(
      "Informe uma justificativa (note) para mudar de OPEN para ACCEPTED_RISK",
    )
    expect((): void =>
      assertNoteGiven("OPEN", "ACCEPTED_RISK", "Risco baixo e controlado."),
    ).not.toThrow()
    expect((): void =>
      assertNoteGiven("OPEN", "IN_PROGRESS", undefined),
    ).not.toThrow()
  })
})
