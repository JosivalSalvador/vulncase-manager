import type { ReactNode } from "react"

import { formatDateTime } from "./date-time"
import { formatDueDate, isOverdue } from "./due-date"
import type { Finding } from "./types"

type FindingDetailsProps = {
  finding: Finding
  // Código OWASP -> nome em português. Sem ele (ainda carregando ou falhou),
  // aparece só o código.
  owaspNames?: Map<string, string>
}

function Empty({ children }: { children: ReactNode }) {
  return <span className="text-muted-foreground">{children}</span>
}

function Detail({ label, children }: { label: string; children: ReactNode }) {
  return (
    <div className="space-y-0.5">
      <dt className="text-muted-foreground">{label}</dt>
      <dd>{children}</dd>
    </div>
  )
}

function Block({ title, children }: { title: string; children: ReactNode }) {
  return (
    <section className="space-y-2 rounded-xl border bg-card p-4">
      <h2 className="font-medium">{title}</h2>
      {children}
    </section>
  )
}

export function FindingDetails({ finding, owaspNames }: FindingDetailsProps) {
  const owaspName =
    finding.owaspCategory === null
      ? undefined
      : owaspNames?.get(finding.owaspCategory)

  return (
    <div className="space-y-4">
      <Block title="Descrição">
        {/* Texto puro: o React escapa, e as quebras de linha são mantidas. */}
        <p className="text-sm whitespace-pre-line">{finding.description}</p>
      </Block>

      <Block title="Correção proposta">
        {finding.remediation ? (
          <p className="text-sm whitespace-pre-line">{finding.remediation}</p>
        ) : (
          <p className="text-sm">
            <Empty>Nenhuma correção proposta ainda.</Empty>
          </p>
        )}
      </Block>

      <Block title="Detalhes">
        <dl className="grid gap-x-6 gap-y-4 text-sm sm:grid-cols-2 lg:grid-cols-3">
          <Detail label="Ativo">
            {finding.asset?.name ?? <Empty>Sem ativo</Empty>}
          </Detail>
          <Detail label="Responsável">
            {finding.assignee?.fullname ?? <Empty>Sem responsável</Empty>}
          </Detail>
          <Detail label="Registrado por">{finding.reporter.fullname}</Detail>
          <Detail label="Prazo">
            {finding.dueDate === null ? (
              <Empty>Sem prazo</Empty>
            ) : (
              <span className="flex flex-wrap items-center gap-2 tabular-nums">
                {formatDueDate(finding.dueDate)}
                {/* Texto, não só cor: quem não distingue cores também vê. */}
                {isOverdue(finding) && (
                  <span className="rounded-md bg-destructive/10 px-1.5 py-0.5 text-xs font-medium text-destructive">
                    Vencido
                  </span>
                )}
              </span>
            )}
          </Detail>
          <Detail label="Categoria OWASP">
            {finding.owaspCategory === null ? (
              <Empty>Sem categoria</Empty>
            ) : owaspName ? (
              `${finding.owaspCategory} - ${owaspName}`
            ) : (
              finding.owaspCategory
            )}
          </Detail>
          <Detail label="CWE">
            {finding.cwe ?? <Empty>Não informado</Empty>}
          </Detail>
          <Detail label="CVE">
            {finding.cve ?? <Empty>Não informado</Empty>}
          </Detail>
          <Detail label="Registrado em">
            <span className="tabular-nums">
              {formatDateTime(finding.createdAt)}
            </span>
          </Detail>
          <Detail label="Atualizado em">
            <span className="tabular-nums">
              {formatDateTime(finding.updatedAt)}
            </span>
          </Detail>
        </dl>
      </Block>
    </div>
  )
}
