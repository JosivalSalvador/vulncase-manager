import { UserCog } from "lucide-react"
import { useEffect, useState } from "react"
import { useSearchParams } from "react-router"

import { FormField } from "@/components/form-field"
import { PaginationControls } from "@/components/pagination-controls"
import { Button } from "@/components/ui/button"
import { ROLES, type Role } from "@/features/auth/types"
import { useCurrentUser } from "@/features/auth/use-current-user"
import { ChangeRoleDialog } from "@/features/users/change-role-dialog"
import { canChangeRole } from "@/features/users/permissions"
import { RoleFilter } from "@/features/users/role-filter"
import type { ManagedUser } from "@/features/users/types"
import { useUsers } from "@/features/users/use-users"
import { UserListTable } from "@/features/users/user-list-table"
import { useDebouncedValue } from "@/hooks/use-debounced-value"

const PAGE_SIZE = 10
const SEARCH_DELAY_MS = 300

// Página inválida na URL (?page=abc, 0, -1) vira a primeira.
function parsePage(value: string | null): number {
  const page = Number(value)

  return Number.isInteger(page) && page >= 1 ? page : 1
}

// Papel inválido na URL (?role=ROOT) vira "todos".
function parseRole(value: string | null): Role | undefined {
  return ROLES.find((role) => role === value)
}

// A rota já é só para ADMIN (RequireRole). O back confere de novo em cada
// chamada.
export function AdminUsersPage() {
  const [searchParams, setSearchParams] = useSearchParams()
  const page = parsePage(searchParams.get("page"))
  const role = parseRole(searchParams.get("role"))
  const search = searchParams.get("search") ?? ""

  const [term, setTerm] = useState(search)
  const debouncedTerm = useDebouncedValue(term, SEARCH_DELAY_MS).trim()

  // A busca mudou: volta para a primeira página, sem empilhar histórico.
  useEffect(() => {
    if (debouncedTerm === search) return

    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current)

        params.delete("page")
        if (debouncedTerm) params.set("search", debouncedTerm)
        else params.delete("search")

        return params
      },
      { replace: true },
    )
  }, [debouncedTerm, search, setSearchParams])

  function goToPage(next: number) {
    setSearchParams((current) => {
      const params = new URLSearchParams(current)

      if (next > 1) params.set("page", String(next))
      else params.delete("page")

      return params
    })
  }

  function changeRole(next: Role | undefined) {
    setSearchParams((current) => {
      const params = new URLSearchParams(current)

      params.delete("page")
      if (next) params.set("role", next)
      else params.delete("role")

      return params
    })
  }

  const { data, isPending, error, refetch, isPlaceholderData } = useUsers({
    page,
    pageSize: PAGE_SIZE,
    search,
    role,
  })

  const isEmpty = data !== undefined && data.data.length === 0
  const outOfRange = isEmpty && data.meta.total > 0
  const emptyMessage =
    search !== "" || role !== undefined
      ? "Nenhum usuário encontrado com esse filtro."
      : "Nenhum usuário ainda."

  const { data: user } = useCurrentUser()
  const [changing, setChanging] = useState<ManagedUser | null>(null)

  // A linha de quem está logado fica sem o botão: ninguém muda o próprio papel.
  const renderActions = user
    ? (target: ManagedUser) =>
        canChangeRole(user, target) ? (
          <div className="flex justify-end">
            <Button
              variant="ghost"
              size="icon-sm"
              aria-label={`Mudar o papel de ${target.fullname}`}
              onClick={() => setChanging(target)}
            >
              <UserCog />
            </Button>
          </div>
        ) : null
    : undefined

  return (
    <div className="space-y-6 p-4 md:p-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Usuários</h1>
        <p className="text-sm text-muted-foreground">
          Toda conta nova começa como analista. Aqui o administrador muda o
          papel de cada pessoa, menos o próprio.
        </p>
      </header>

      <div className="flex flex-wrap items-end gap-4">
        <div className="w-full max-w-sm">
          <FormField
            label="Buscar por nome ou e-mail"
            type="search"
            autoComplete="off"
            value={term}
            onChange={(event) => setTerm(event.target.value)}
          />
        </div>
        <RoleFilter value={role} onChange={changeRole} />
      </div>

      {isPending && (
        <p role="status" className="text-muted-foreground">
          Carregando…
        </p>
      )}

      {error && (
        <div className="space-y-2">
          <p role="alert" className="text-destructive">
            {error.message}
          </p>
          <Button variant="outline" onClick={() => void refetch()}>
            Tentar de novo
          </Button>
        </div>
      )}

      {data && (
        <div
          aria-busy={isPlaceholderData}
          className={isPlaceholderData ? "opacity-60" : undefined}
        >
          {isEmpty ? (
            <div className="space-y-2">
              <p className="text-muted-foreground">
                {outOfRange ? "Nenhum usuário nesta página." : emptyMessage}
              </p>
              {outOfRange && (
                <Button variant="outline" onClick={() => goToPage(1)}>
                  Ir para a primeira página
                </Button>
              )}
            </div>
          ) : (
            <>
              <UserListTable
                users={data.data}
                currentUserId={user?.id}
                renderActions={renderActions}
              />
              <PaginationControls
                page={data.meta.page}
                totalPages={data.meta.totalPages}
                onPageChange={goToPage}
              />
            </>
          )}
        </div>
      )}

      {changing && (
        <ChangeRoleDialog user={changing} onClose={() => setChanging(null)} />
      )}
    </div>
  )
}
