import { NavLink } from "react-router"

const TABS = [
  { label: "Visão geral", path: "", end: true },
  { label: "Achados", path: "/findings", end: false },
  { label: "Ativos", path: "/assets", end: false },
  { label: "Membros", path: "/members", end: false },
] as const

// Navegação entre as páginas de um projeto. São links (cada aba tem a sua
// URL), então o NavLink marca a atual com aria-current="page"; o destaque usa
// peso, cor e um traço embaixo, não só a cor.
export function ProjectTabs({ projectId }: { projectId: string }) {
  return (
    <nav aria-label="Seções do projeto" className="border-b">
      <ul className="-mb-px flex gap-1 overflow-x-auto">
        {TABS.map((tab) => (
          <li key={tab.label}>
            <NavLink
              to={`/projects/${projectId}${tab.path}`}
              end={tab.end}
              className={({ isActive }) =>
                `inline-flex h-10 items-center border-b-2 px-3 text-sm whitespace-nowrap transition-colors outline-none focus-visible:ring-3 focus-visible:ring-ring/50 ${
                  isActive
                    ? "border-foreground font-semibold text-foreground"
                    : "border-transparent text-muted-foreground hover:border-border hover:text-foreground"
                }`
              }
            >
              {tab.label}
            </NavLink>
          </li>
        ))}
      </ul>
    </nav>
  )
}
