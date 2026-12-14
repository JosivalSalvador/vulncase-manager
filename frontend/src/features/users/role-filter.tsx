import { Button } from "@/components/ui/button"
import { ROLE_LABELS, ROLES, type Role } from "@/features/auth/types"

type RoleFilterProps = {
  // undefined = todos os papéis.
  value: Role | undefined
  onChange: (role: Role | undefined) => void
}

// Botões em vez de um menu, como no filtro de ativos: são só 3 papéis.
export function RoleFilter({ value, onChange }: RoleFilterProps) {
  return (
    <div
      role="group"
      aria-label="Filtrar por papel"
      className="flex flex-wrap gap-2"
    >
      <Button
        variant={value === undefined ? "default" : "outline"}
        size="sm"
        aria-pressed={value === undefined}
        onClick={() => onChange(undefined)}
      >
        Todos
      </Button>
      {ROLES.map((role) => (
        <Button
          key={role}
          variant={value === role ? "default" : "outline"}
          size="sm"
          aria-pressed={value === role}
          onClick={() => onChange(role)}
        >
          {ROLE_LABELS[role]}
        </Button>
      ))}
    </div>
  )
}
