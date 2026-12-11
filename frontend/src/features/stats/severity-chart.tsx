import { Link } from "react-router"

import { SEVERITIES, type Severity } from "@/features/findings/labels"

import { EmptyNote, Panel } from "./panel"
import { niceScale } from "./scale"

type SeverityChartProps = {
  // Só os pendentes de correção (OPEN e IN_PROGRESS): a soma é o indicador
  // "Pendentes de correção".
  counts: Record<Severity, number>
  // Link de cada barra para a lista filtrada (só quando há um projeto).
  hrefFor?: (severity: Severity) => string
  className?: string
}

const TITLE = "Severidade dos pendentes"

// Barras horizontais com eixo numérico explícito (0 até um valor redondo). A
// barra não tem trilho de fundo, para não parecer barra de progresso, e o
// rótulo e o número estão sempre em texto: a cor é só reforço.
export function SeverityChart({
  counts,
  hrefFor,
  className,
}: SeverityChartProps) {
  const total = SEVERITIES.reduce((sum, item) => sum + counts[item.value], 0)
  const scale = niceScale(Math.max(...SEVERITIES.map((s) => counts[s.value])))

  return (
    <Panel title={TITLE} className={className}>
      {total === 0 ? (
        <EmptyNote>Nenhum achado pendente de correção.</EmptyNote>
      ) : (
        <div className="grid grid-cols-[7rem_1fr_2.5rem] items-center gap-x-3 gap-y-2.5 text-sm">
          <ul aria-label={TITLE} className="contents">
            {SEVERITIES.map((item) => {
              const value = counts[item.value]
              const href = hrefFor?.(item.value)
              const label = href ? (
                <Link
                  to={href}
                  className="rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  {item.label}
                </Link>
              ) : (
                item.label
              )

              return (
                <li key={item.value} className="contents">
                  <span className="truncate">{label}</span>
                  <span aria-hidden="true" className="relative h-3">
                    {value > 0 && (
                      <span
                        className={`absolute inset-y-0 left-0 rounded-r-sm ${item.color}`}
                        style={{
                          width: `max(${(value / scale.max) * 100}%, 3px)`,
                        }}
                      />
                    )}
                  </span>
                  <span className="text-right font-medium tabular-nums">
                    {value}
                  </span>
                </li>
              )
            })}
          </ul>
          <span aria-hidden="true" />
          <Axis ticks={scale.ticks} max={scale.max} />
          <span aria-hidden="true" />
        </div>
      )}
    </Panel>
  )
}

// Eixo com as marcas da escala, alinhado à área das barras.
function Axis({ ticks, max }: { ticks: number[]; max: number }) {
  return (
    <span
      aria-hidden="true"
      className="relative mt-1 h-5 border-t border-border text-xs text-muted-foreground tabular-nums"
    >
      {ticks.map((tick) => (
        <span
          key={tick}
          className="absolute top-0 -translate-x-1/2 pt-1 before:absolute before:-top-px before:left-1/2 before:h-1.5 before:w-px before:bg-border"
          style={{ left: `${(tick / max) * 100}%` }}
        >
          {tick}
        </span>
      ))}
    </span>
  )
}
