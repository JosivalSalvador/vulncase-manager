import {
  CalendarClock,
  ChevronRight,
  Clock,
  Layers,
  TriangleAlert,
  type LucideIcon,
} from "lucide-react"
import { Link } from "react-router"

export type KpiValues = {
  // Pendentes: OPEN e IN_PROGRESS (OPEN_STATUSES do back).
  open: number
  // Pendentes de severidade crítica.
  openCritical: number
  // Pendentes com prazo antes de hoje.
  overdue: number
  // Pendentes criados há mais de staleDays dias.
  stale: number
  staleDays: number
}

export type KpiKey = "open" | "openCritical" | "overdue" | "stale"

type Tone = "neutral" | "danger" | "warning"

type KpiCardsProps = {
  values: KpiValues
  // Para onde cada indicador leva (lista de achados filtrada). Sem link, o
  // cartão é só informativo.
  links?: Partial<Record<KpiKey, string>>
}

const TONE: Record<Tone, { card: string; value: string; icon: string }> = {
  neutral: {
    card: "border-border",
    value: "text-foreground",
    icon: "text-muted-foreground",
  },
  danger: {
    card: "border-tone-danger/40 bg-tone-danger/5",
    value: "text-tone-danger",
    icon: "text-tone-danger",
  },
  warning: {
    card: "border-tone-warning/40 bg-tone-warning/5",
    value: "text-tone-warning",
    icon: "text-tone-warning",
  },
}

type Card = {
  key: KpiKey
  label: string
  value: number
  icon: LucideIcon
  // Tom quando o valor é maior que zero. Zero nunca ganha destaque.
  tone: Tone
}

function cardsOf(values: KpiValues): Card[] {
  return [
    {
      key: "open",
      label: "Pendentes de correção",
      value: values.open,
      icon: Layers,
      tone: "neutral",
    },
    {
      key: "openCritical",
      label: "Críticos pendentes",
      value: values.openCritical,
      icon: TriangleAlert,
      tone: "danger",
    },
    {
      key: "overdue",
      label: "Vencidos",
      value: values.overdue,
      icon: Clock,
      tone: "warning",
    },
    {
      key: "stale",
      label: `Parados há mais de ${values.staleDays} dias`,
      value: values.stale,
      icon: CalendarClock,
      tone: "warning",
    },
  ]
}

// Os quatro indicadores operacionais, iguais no dashboard e no projeto.
export function KpiCards({ values, links }: KpiCardsProps) {
  return (
    <ul
      aria-label="Indicadores"
      className="grid grid-cols-1 gap-3 sm:grid-cols-2 xl:grid-cols-4"
    >
      {cardsOf(values).map((card) => {
        const tone = TONE[card.value > 0 ? card.tone : "neutral"]
        const Icon = card.icon
        const href = links?.[card.key]
        const body = (
          <>
            <div className="flex items-start justify-between gap-2">
              <span className="text-sm font-medium">{card.label}</span>
              <Icon
                aria-hidden="true"
                className={`size-4 shrink-0 ${tone.icon}`}
              />
            </div>
            <span
              className={`text-3xl leading-none font-semibold tabular-nums ${tone.value}`}
            >
              {card.value}
            </span>
            {href && (
              <ChevronRight
                aria-hidden="true"
                className="size-4 shrink-0 self-end text-muted-foreground transition-transform group-hover:translate-x-0.5"
              />
            )}
          </>
        )
        const box = `flex h-full flex-col gap-3 rounded-xl border bg-card p-4 ${tone.card}`

        return (
          <li key={card.key}>
            {href ? (
              <Link
                to={href}
                className={`group ${box} transition-colors outline-none hover:bg-muted/60 focus-visible:ring-3 focus-visible:ring-ring/50`}
              >
                {body}
              </Link>
            ) : (
              <div className={box}>{body}</div>
            )}
          </li>
        )
      })}
    </ul>
  )
}
