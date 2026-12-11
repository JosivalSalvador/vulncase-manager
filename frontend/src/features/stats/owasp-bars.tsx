import { Link } from "react-router"

import { findingsHref, PENDING_STATUSES } from "@/features/findings/filters"

import { EmptyNote, Panel } from "./panel"

type Entry = { category: string; count: number }

type OwaspBarsProps = {
  projectId: string
  // Só os pendentes de correção, já ordenados do back (mais frequente antes).
  entries: Entry[]
  // Nome em português de cada código; sem ele, aparece só o código.
  names?: Map<string, string>
  className?: string
}

const TITLE = "Categorias OWASP dos pendentes"

// Ranking compacto das categorias OWASP, no mesmo desenho de linha do gráfico
// de severidade (rótulo, barra, número), para os dois lerem igual lado a lado.
// O código traz a edição (ex.: "A01:2021"), mantida como está nos dados. As
// barras são neutras: é contexto, com menos peso que os indicadores.
export function OwaspBars({
  projectId,
  entries,
  names,
  className,
}: OwaspBarsProps) {
  const max = Math.max(1, ...entries.map((entry) => entry.count))

  return (
    <Panel title={TITLE} className={className}>
      {entries.length === 0 ? (
        <EmptyNote>Nenhum achado pendente com categoria OWASP.</EmptyNote>
      ) : (
        <ol
          aria-label={TITLE}
          className="grid grid-cols-[minmax(0,3fr)_minmax(0,2fr)_2.5rem] items-center gap-x-3 gap-y-2.5 text-sm"
        >
          {entries.map((entry) => {
            const name = names?.get(entry.category)

            return (
              <li key={entry.category} className="contents">
                <Link
                  to={findingsHref(projectId, {
                    owasp: entry.category,
                    status: PENDING_STATUSES,
                  })}
                  title={name ? `${entry.category} · ${name}` : entry.category}
                  className="truncate rounded-sm underline-offset-4 outline-none hover:underline focus-visible:ring-3 focus-visible:ring-ring/50"
                >
                  <span className="font-medium tabular-nums">
                    {entry.category}
                  </span>
                  {name && (
                    <span className="text-muted-foreground"> · {name}</span>
                  )}
                </Link>
                <span aria-hidden="true" className="relative h-3">
                  <span
                    className="absolute inset-y-0 left-0 rounded-r-sm bg-muted-foreground/50"
                    style={{ width: `${(entry.count / max) * 100}%` }}
                  />
                </span>
                <span className="text-right font-medium tabular-nums">
                  {entry.count}
                </span>
              </li>
            )
          })}
        </ol>
      )}
    </Panel>
  )
}
