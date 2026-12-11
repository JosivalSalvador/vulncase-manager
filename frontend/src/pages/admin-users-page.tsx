import { useEffect, useState } from "react"
import { useSearchParams } from "react-router"

import { FormField } from "@/components/form-field"
import { FormSelect } from "@/components/form-select"
import { PaginationControls } from "@/components/pagination-controls"
import { Button } from "@/components/ui/button"
import { ROLE_LABELS, ROLES, type Role } from "@/features/auth/types"
import { useCurrentUser } from "@/features/auth/use-current-user"
import type { ManagedUser } from "@/features/users/types"
import { useUpdateUserRole, useUsers } from "@/features/users/use-users"
import { useDebouncedValue } from "@/hooks/use-debounced-value"

const PAGE_SIZE = 10
const SEARCH_DELAY_MS = 300
const dateFormat = new Intl.DateTimeFormat("pt-BR")

function parsePage(value: string | null): number {
  const page = Number(value)
  return Number.isInteger(page) && page >= 1 ? page : 1
}

function parseRole(value: string | null): Role | undefined {
  return ROLES.find((role) => role === value)
}

// Resultado da última mudança de papel, para mostrar acima da tabela.
type Outcome =
  | { kind: "success"; message: string }
  | { kind: "error"; message: string; retry: () => void }

export function AdminUsersPage() {
  const { data: me } = useCurrentUser()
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

  function setParam(key: "page" | "role", value: string | undefined) {
    setSearchParams((current) => {
      const params = new URLSearchParams(current)
      if (key !== "page") params.delete("page")
      if (value) params.set(key, value)
      else params.delete(key)
      return params
    })
  }

  const users = useUsers({
    page,
    pageSize: PAGE_SIZE,
    search: search || undefined,
    role,
  })
  const update = useUpdateUserRole()
  // Quem está sendo alterado agora (o select dessa linha fica travado).
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [outcome, setOutcome] = useState<Outcome | null>(null)

  function changeRole(user: ManagedUser, next: Role) {
    if (next === user.role) return
    setPendingId(user.id)
    setOutcome(null)
    update.mutate(
      { id: user.id, role: next },
      {
        onSuccess: (saved) =>
          setOutcome({
            kind: "success",
            message: `${saved.fullname} agora é ${ROLE_LABELS[saved.role]}.`,
          }),
        // O select volta sozinho para o papel salvo (ele mostra o dado do
        // servidor); o botão deixa tentar a mesma mudança de novo.
        onError: (error) =>
          setOutcome({
            kind: "error",
            message: `Não foi possível mudar o papel de ${user.fullname}: ${error.message}`,
            retry: () => changeRole(user, next),
          }),
        onSettled: () => setPendingId(null),
      },
    )
  }

  const data = users.data
  const isFiltered = search !== "" || role !== undefined
  const isEmpty = data !== undefined && data.data.length === 0
  // Mudar o papel de alguém pode esvaziar a última página de uma lista
  // filtrada. A resposta do servidor diz quantas páginas restam; fora desse
  // intervalo, a tela volta à última página válida (ou à primeira, se não
  // sobrou ninguém), mantendo a busca e o papel na URL.
  const lastPage = data ? Math.max(data.meta.totalPages, 1) : 1
  const isOutOfRange =
    data !== undefined && !users.isPlaceholderData && page > lastPage

  useEffect(() => {
    if (!isOutOfRange) return
    setSearchParams(
      (current) => {
        const params = new URLSearchParams(current)
        if (lastPage > 1) params.set("page", String(lastPage))
        else params.delete("page")
        return params
      },
      { replace: true },
    )
  }, [isOutOfRange, lastPage, setSearchParams])

  // Página vazia além da primeira: a tela está indo para uma página válida.
  const isRedirecting = isEmpty && page > 1

  return (
    <div className="space-y-6 p-4 md:p-8">
      <header className="space-y-1">
        <h1 className="text-2xl font-semibold">Usuários</h1>
        <p className="text-sm text-muted-foreground">
          Defina o papel de cada pessoa: Administrador gerencia tudo, Analista
          registra e trata achados, Leitor só consulta.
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
        <div className="w-44">
          <FormSelect
            label="Papel"
            value={role ?? ""}
            onChange={(event) =>
              setParam("role", event.target.value || undefined)
            }
          >
            <option value="">Todos</option>
            {ROLES.map((item) => (
              <option key={item} value={item}>
                {ROLE_LABELS[item]}
              </option>
            ))}
          </FormSelect>
        </div>
      </div>

      {outcome?.kind === "success" && (
        <p role="status" className="text-sm text-foreground">
          {outcome.message}
        </p>
      )}
      {outcome?.kind === "error" && (
        <div className="flex flex-wrap items-center gap-3">
          <p role="alert" className="text-sm text-destructive">
            {outcome.message}
          </p>
          <Button variant="outline" size="sm" onClick={outcome.retry}>
            Tentar de novo
          </Button>
        </div>
      )}

      {(users.isPending || isRedirecting) && (
        <p role="status" className="text-muted-foreground">
          Carregando…
        </p>
      )}

      {users.error && (
        <div className="space-y-2">
          <p role="alert" className="text-destructive">
            {users.error.message}
          </p>
          <Button variant="outline" onClick={() => void users.refetch()}>
            Tentar de novo
          </Button>
        </div>
      )}

      {data && !isRedirecting && (
        <div
          aria-busy={users.isPlaceholderData}
          className={users.isPlaceholderData ? "opacity-60" : undefined}
        >
          {isEmpty ? (
            <p className="text-muted-foreground">
              {isFiltered
                ? "Nenhum usuário encontrado com esse filtro."
                : "Nenhum usuário cadastrado."}
            </p>
          ) : (
            <div className="space-y-3">
              <p className="text-sm text-muted-foreground">
                {data.meta.total}{" "}
                {data.meta.total === 1 ? "usuário" : "usuários"}
              </p>
              <div className="overflow-x-auto rounded-xl border bg-card">
                <table className="w-full text-sm">
                  <caption className="sr-only">Lista de usuários</caption>
                  <thead className="text-muted-foreground">
                    <tr className="border-b text-left">
                      <th scope="col" className="p-3 font-medium">
                        Nome
                      </th>
                      <th scope="col" className="p-3 font-medium">
                        E-mail
                      </th>
                      <th scope="col" className="p-3 font-medium">
                        Papel
                      </th>
                      <th
                        scope="col"
                        className="p-3 font-medium whitespace-nowrap"
                      >
                        Cadastro
                      </th>
                    </tr>
                  </thead>
                  <tbody>
                    {data.data.map((user) => {
                      const isMe = user.id === me?.id
                      return (
                        <tr key={user.id} className="border-b last:border-0">
                          <th scope="row" className="p-3 text-left font-medium">
                            <span className="flex flex-wrap items-center gap-2">
                              {user.fullname}
                              {isMe && (
                                <span className="rounded-md border px-1.5 py-0.5 text-xs font-normal text-muted-foreground">
                                  Você
                                </span>
                              )}
                            </span>
                          </th>
                          <td className="p-3 text-muted-foreground">
                            {user.email}
                          </td>
                          <td className="w-48 p-3">
                            <FormSelect
                              label={`Papel de ${user.fullname}`}
                              hideLabel
                              value={user.role}
                              disabled={isMe || pendingId === user.id}
                              title={
                                isMe
                                  ? "Você não pode alterar o seu próprio papel"
                                  : undefined
                              }
                              onChange={(event) => {
                                const next = parseRole(event.target.value)
                                if (next) changeRole(user, next)
                              }}
                            >
                              {ROLES.map((item) => (
                                <option key={item} value={item}>
                                  {ROLE_LABELS[item]}
                                </option>
                              ))}
                            </FormSelect>
                            {isMe && (
                              <p className="mt-1 text-xs text-muted-foreground">
                                Outro administrador precisa mudar o seu papel.
                              </p>
                            )}
                          </td>
                          <td className="p-3 whitespace-nowrap tabular-nums">
                            {dateFormat.format(new Date(user.createdAt))}
                          </td>
                        </tr>
                      )
                    })}
                  </tbody>
                </table>
              </div>
              <PaginationControls
                page={data.meta.page}
                totalPages={data.meta.totalPages}
                onPageChange={(next) =>
                  setParam("page", next > 1 ? String(next) : undefined)
                }
              />
            </div>
          )}
        </div>
      )}
    </div>
  )
}
