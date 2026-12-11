import { projectInitials, projectToneIndex } from "./project-initials"

// Identificador visual do projeto: as iniciais do nome num quadro de tom
// suave. O projeto não tem tipo nem ícone nos dados, então nada é inventado.
// Os tons ficam fora do vermelho, laranja e âmbar (urgência) e são fixos por
// projeto, para diferenciar sem competir com os indicadores.
const PROJECT_TONES = [
  "bg-indigo-100 text-indigo-800 dark:bg-indigo-950 dark:text-indigo-200",
  "bg-sky-100 text-sky-800 dark:bg-sky-950 dark:text-sky-200",
  "bg-emerald-100 text-emerald-800 dark:bg-emerald-950 dark:text-emerald-200",
  "bg-fuchsia-100 text-fuchsia-800 dark:bg-fuchsia-950 dark:text-fuchsia-200",
  "bg-lime-100 text-lime-800 dark:bg-lime-950 dark:text-lime-200",
  "bg-stone-200 text-stone-800 dark:bg-stone-800 dark:text-stone-200",
] as const

const SIZE = {
  xs: "size-6 rounded-md text-[10px]",
  sm: "size-9 text-xs",
  lg: "size-12 text-base",
} as const

export function ProjectMonogram({
  id,
  name,
  size = "sm",
}: {
  id: string
  name: string
  size?: keyof typeof SIZE
}) {
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-lg font-semibold tracking-wide ring-1 ring-current/10 ring-inset ${PROJECT_TONES[projectToneIndex(id)]} ${SIZE[size]}`}
    >
      {projectInitials(name)}
    </span>
  )
}
