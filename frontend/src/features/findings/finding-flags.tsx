import { CalendarClock, Clock } from "lucide-react"

// Condições de um achado pendente. Ícone e texto juntos: a cor de atenção é só
// reforço, e as duas condições podem aparecer no mesmo achado.
const FLAG =
  "inline-flex items-center gap-1 rounded-md border border-tone-warning/40 px-1.5 py-0.5 text-xs font-medium whitespace-nowrap text-tone-warning"

export function OverdueFlag({ dueDate }: { dueDate?: string | null }) {
  return (
    <span className={FLAG} title={dueDate ? `Prazo: ${dueDate}` : undefined}>
      <Clock aria-hidden="true" className="size-3" />
      Vencido
    </span>
  )
}

export function StaleFlag({ staleDays }: { staleDays: number }) {
  return (
    <span className={FLAG}>
      <CalendarClock aria-hidden="true" className="size-3" />
      Parado há {staleDays}+ dias
    </span>
  )
}
