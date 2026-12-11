import { Archive, ArchiveRestore } from "lucide-react"
import { useId, useState } from "react"

import { PaginationControls } from "@/components/pagination-controls"

import { StatusBadge } from "./badges"
import { formatDateTime } from "./date-time"
import type { FindingHistoryEntry } from "./types"
import { useFindingHistory } from "./use-finding-history"

const PAGE_SIZE = 10

type FindingHistoryProps = {
  projectId: string
  findingId: string
}

function HistoryItem({ entry }: { entry: FindingHistoryEntry }) {
  return (
    <li className="space-y-1 border-b py-3 first:pt-0 last:border-b-0 last:pb-0">
      <p className="flex flex-wrap items-center gap-2 text-sm">
        {entry.action === "ARCHIVED" ? (
          <>
            <Archive className="size-4" aria-hidden="true" />
            Achado arquivado
          </>
        ) : entry.action === "RESTORED" ? (
          <>
            <ArchiveRestore className="size-4" aria-hidden="true" />
            Achado restaurado
          </>
        ) : entry.fromStatus === null ? (
          <>
            Achado registrado como
            <StatusBadge status={entry.toStatus} />
          </>
        ) : (
          <>
            <StatusBadge status={entry.fromStatus} />
            <span aria-hidden="true">→</span>
            <span className="sr-only">para</span>
            <StatusBadge status={entry.toStatus} />
          </>
        )}
      </p>
      <p className="text-xs text-muted-foreground tabular-nums">
        por {entry.changedBy.fullname} · {formatDateTime(entry.createdAt)}
      </p>
      {entry.note && (
        <blockquote className="border-l-2 pl-3 text-sm whitespace-pre-line text-foreground/90">
          {entry.note}
        </blockquote>
      )}
    </li>
  )
}

// O back devolve do mais antigo ao mais novo: a primeira linha é a criação.
export function FindingHistory({ projectId, findingId }: FindingHistoryProps) {
  const headingId = useId()
  const [page, setPage] = useState(1)
  const history = useFindingHistory(projectId, findingId, {
    page,
    pageSize: PAGE_SIZE,
  })

  return (
    <section
      aria-labelledby={headingId}
      className="space-y-2 rounded-xl border bg-card p-4"
    >
      <h2 id={headingId} className="font-medium">
        Histórico
      </h2>

      {history.error ? (
        <p role="alert" className="text-sm text-destructive">
          {history.error.message}
        </p>
      ) : !history.data ? (
        <p role="status" className="text-sm text-muted-foreground">
          Carregando histórico…
        </p>
      ) : (
        <>
          <ol>
            {history.data.data.map((entry) => (
              <HistoryItem key={entry.id} entry={entry} />
            ))}
          </ol>
          <PaginationControls
            page={page}
            totalPages={history.data.meta.totalPages}
            onPageChange={setPage}
          />
        </>
      )}
    </section>
  )
}
