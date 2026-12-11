import { describe, expect, it } from "vitest"

import { niceScale } from "./scale"

describe("niceScale", () => {
  it("sem dados, a escala vai de 0 a 1", () => {
    expect(niceScale(0)).toEqual({ max: 1, ticks: [0, 1] })
  })

  it("usa passos inteiros e no máximo 5 intervalos", () => {
    expect(niceScale(3)).toEqual({ max: 3, ticks: [0, 1, 2, 3] })
    expect(niceScale(8)).toEqual({ max: 8, ticks: [0, 2, 4, 6, 8] })
    expect(niceScale(7)).toEqual({ max: 8, ticks: [0, 2, 4, 6, 8] })
    expect(niceScale(23)).toEqual({ max: 25, ticks: [0, 5, 10, 15, 20, 25] })
    expect(niceScale(140)).toEqual({
      max: 150,
      ticks: [0, 50, 100, 150],
    })
  })
})
