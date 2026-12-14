import type { ReactNode } from "react"

import { ROLE_LABELS } from "@/features/auth/types"

import type { ManagedUser } from "./types"

const dateFormat = new Intl.DateTimeFormat("pt-BR")

type UserListTableProps = {
  users: ManagedUser[]
  // Quem está logado: a linha dele ganha a marca "Você".
  currentUserId?: string
  // Sem isso, a tabela não tem coluna de ações.
  renderActions?: (user: ManagedUser) => ReactNode
}

export function UserListTable({
  users,
  currentUserId,
  renderActions,
}: UserListTableProps) {
  return (
    <div className="overflow-x-auto rounded-xl border bg-card">
      <table className="w-full text-sm">
        <caption className="sr-only">Lista de usuários</caption>
        <thead className="text-muted-foreground">
          <tr className="border-b text-left">
            <th scope="col" className="p-3 font-medium">
              Usuário
            </th>
            <th scope="col" className="p-3 font-medium">
              E-mail
            </th>
            <th scope="col" className="p-3 font-medium">
              Papel
            </th>
            <th scope="col" className="p-3 font-medium whitespace-nowrap">
              Criado em
            </th>
            {renderActions && (
              <th scope="col" className="p-3">
                <span className="sr-only">Ações</span>
              </th>
            )}
          </tr>
        </thead>
        <tbody>
          {users.map((user) => (
            <tr key={user.id} className="border-b last:border-0">
              <th scope="row" className="p-3 text-left font-medium">
                <span className="flex flex-wrap items-center gap-2">
                  {user.fullname}
                  {user.id === currentUserId && (
                    <span className="rounded-md border px-1.5 py-0.5 text-xs font-normal text-muted-foreground">
                      Você
                    </span>
                  )}
                </span>
              </th>
              <td className="p-3 text-muted-foreground">{user.email}</td>
              <td className="p-3 whitespace-nowrap">
                {ROLE_LABELS[user.role]}
              </td>
              <td className="p-3 whitespace-nowrap tabular-nums">
                {dateFormat.format(new Date(user.createdAt))}
              </td>
              {renderActions && (
                <td className="p-3 whitespace-nowrap">{renderActions(user)}</td>
              )}
            </tr>
          ))}
        </tbody>
      </table>
    </div>
  )
}
