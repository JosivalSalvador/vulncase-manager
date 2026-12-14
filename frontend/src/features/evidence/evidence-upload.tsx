import { Upload } from "lucide-react"
import { useId, useRef, useState, type ChangeEvent } from "react"

import { Button } from "@/components/ui/button"

import {
  formatFileSize,
  MAX_EVIDENCE_BYTES,
  MAX_EVIDENCE_PER_FINDING,
} from "./labels"
import { checkEvidenceFile } from "./schema"
import { useUploadEvidence } from "./use-evidence-mutations"

// Só filtra o seletor de arquivos do sistema. Quem decide o tipo é o back, pelo
// conteúdo do arquivo.
const ACCEPT =
  "image/png,image/jpeg,image/webp,image/gif,application/pdf,text/plain"

type EvidenceUploadProps = {
  projectId: string
  findingId: string
  // Já tem 10: o botão fica desativado.
  full: boolean
}

// Devolve um fragmento para o cabeçalho da seção: o botão fica ao lado do
// título, e as mensagens (basis-full) descem para a linha de baixo.
export function EvidenceUpload({
  projectId,
  findingId,
  full,
}: EvidenceUploadProps) {
  const hintId = useId()
  const inputRef = useRef<HTMLInputElement>(null)
  const upload = useUploadEvidence(projectId, findingId)
  const [fileError, setFileError] = useState<string | null>(null)
  const [sentName, setSentName] = useState<string | null>(null)

  function handleChange(event: ChangeEvent<HTMLInputElement>) {
    const file = event.target.files?.[0]
    // Limpa o campo, para o mesmo arquivo poder ser escolhido de novo.
    event.target.value = ""
    if (!file) return

    setSentName(null)
    upload.reset()

    const problem = checkEvidenceFile(file)
    setFileError(problem)
    if (problem) return

    upload.mutate(file, {
      onSuccess: (evidence) => setSentName(evidence.originalName),
    })
  }

  const error = fileError ?? upload.error?.message

  return (
    <>
      <input
        ref={inputRef}
        type="file"
        accept={ACCEPT}
        aria-label="Arquivo da evidência"
        className="hidden"
        onChange={handleChange}
      />
      <Button
        variant="outline"
        size="sm"
        disabled={full || upload.isPending}
        aria-describedby={hintId}
        onClick={() => inputRef.current?.click()}
      >
        <Upload data-icon="inline-start" />
        {upload.isPending ? "Enviando…" : "Enviar evidência"}
      </Button>

      <p id={hintId} className="basis-full text-xs text-muted-foreground">
        {full
          ? `Limite de ${MAX_EVIDENCE_PER_FINDING} evidências por achado. Exclua uma para enviar outra.`
          : `PNG, JPG, WEBP, GIF, PDF ou texto puro, até ${formatFileSize(MAX_EVIDENCE_BYTES)}.`}
      </p>

      {error && (
        <p role="alert" className="basis-full text-sm text-destructive">
          {error}
        </p>
      )}
      {sentName && (
        <p role="status" className="basis-full text-sm text-muted-foreground">
          “{sentName}” enviada.
        </p>
      )}
    </>
  )
}
