import { ChevronDown, Download } from "lucide-react"

import { Button } from "@/components/ui/button"
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu"
import { apiUrl } from "@/lib/api"

const FORMATS = [
  { format: "md", label: "Relatório em Markdown" },
  { format: "csv", label: "Relatório em CSV" },
] as const

// Um botão só, com os formatos num menu. Exportar é leitura: o back deixa
// qualquer membro do projeto baixar, inclusive o VIEWER, então não há trava
// por perfil aqui.
//
// Cada item é um link direto para a API: o navegador manda o cookie de sessão
// e baixa o arquivo (o back responde como attachment). Em outra aba, para um
// erro do back não tirar a pessoa do app.
export function ReportDownloads({ projectId }: { projectId: string }) {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger render={<Button variant="outline" />}>
        <Download data-icon="inline-start" />
        Exportar relatório
        <ChevronDown data-icon="inline-end" />
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-auto min-w-52">
        {FORMATS.map(({ format, label }) => (
          <DropdownMenuItem
            key={format}
            render={
              <a
                href={apiUrl(`/projects/${projectId}/report`, { format })}
                target="_blank"
                rel="noopener noreferrer"
              />
            }
          >
            {label}
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  )
}
