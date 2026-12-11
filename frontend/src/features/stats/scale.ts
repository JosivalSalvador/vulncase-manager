// Escala do eixo dos gráficos de barras: passos "redondos" (1, 2, 5, 10, 20...)
// e no máximo 5 intervalos. Assim o eixo tem marcas inteiras e legíveis, e a
// barra mais longa nunca passa do fim da escala.
export function niceScale(max: number): { max: number; ticks: number[] } {
  const target = Math.max(1, Math.ceil(max))
  let step = 1

  for (let magnitude = 1; ; magnitude *= 10) {
    const found = [1, 2, 5].find((base) => target / (base * magnitude) <= 5)
    if (found !== undefined) {
      step = found * magnitude
      break
    }
  }

  const top = Math.ceil(target / step) * step
  const ticks = Array.from(
    { length: top / step + 1 },
    (_, index) => index * step,
  )

  return { max: top, ticks }
}
