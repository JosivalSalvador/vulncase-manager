import { useId, type ReactNode } from "react"

import { Button } from "@/components/ui/button"
import { Skeleton } from "@/components/ui/skeleton"

type PanelProps = {
  title: string
  description?: ReactNode
  // Controles do canto (alternância de recorte, "Ver todos"...).
  action?: ReactNode
  className?: string
  children: ReactNode
}

// Moldura comum das seções do painel: título, uma linha de contexto opcional e
// o conteúdo. A seção é rotulada pelo título, para leitores de tela.
export function Panel({
  title,
  description,
  action,
  className = "",
  children,
}: PanelProps) {
  const titleId = useId()

  return (
    <section
      aria-labelledby={titleId}
      className={`flex flex-col gap-3 rounded-xl border bg-card p-4 ${className}`}
    >
      <header className="flex flex-wrap items-start justify-between gap-x-4 gap-y-2">
        <div className="space-y-0.5">
          <h2 id={titleId} className="text-base font-semibold">
            {title}
          </h2>
          {description && (
            <p className="text-sm text-muted-foreground">{description}</p>
          )}
        </div>
        {action}
      </header>
      {children}
    </section>
  )
}

// Estado de carregamento com o formato aproximado do conteúdo.
export function PanelLoading({
  label = "Carregando…",
  rows = 3,
}: {
  label?: string
  rows?: number
}) {
  return (
    <div role="status" className="space-y-2">
      <span className="sr-only">{label}</span>
      {Array.from({ length: rows }, (_, index) => (
        <Skeleton key={index} className="h-5 w-full" />
      ))}
    </div>
  )
}

export function PanelError({
  message,
  onRetry,
}: {
  message: string
  onRetry: () => void
}) {
  return (
    <div className="space-y-2">
      <p role="alert" className="text-sm text-destructive">
        {message}
      </p>
      <Button variant="outline" size="sm" onClick={onRetry}>
        Tentar de novo
      </Button>
    </div>
  )
}

// Estado vazio que explica o motivo, em vez de um gráfico zerado.
export function EmptyNote({ children }: { children: ReactNode }) {
  return <p className="text-sm text-muted-foreground">{children}</p>
}
