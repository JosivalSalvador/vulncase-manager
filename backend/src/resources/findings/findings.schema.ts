import { z } from "zod"

import { paginationSchema } from "../../utils/pagination.js"
import { owaspCodes } from "../catalog/catalog.data.js"

export const severitySchema = z.enum([
  "CRITICAL",
  "HIGH",
  "MEDIUM",
  "LOW",
  "INFO",
])

export const findingStatusSchema = z.enum([
  "OPEN",
  "IN_PROGRESS",
  "FIXED",
  "VERIFIED",
  "ACCEPTED_RISK",
  "FALSE_POSITIVE",
])

const titleSchema = z.string().trim().min(3).max(200)
const descriptionSchema = z.string().trim().min(10).max(10000)
const remediationSchema = z.string().trim().min(1).max(10000)

// Ex.: "A03:2021". Só aceita categorias que existem no catálogo (2021 e 2025),
// e normaliza minúsculas para maiúsculas.
const owaspSchema = z
  .string()
  .trim()
  .toUpperCase()
  .pipe(
    z.enum(owaspCodes, {
      error: "Categoria OWASP inválida. Consulte GET /catalog/owasp",
    }),
  )

// Ex.: "CWE-89"
const cweSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^CWE-\d{1,5}$/, "Use o formato CWE-89")

// Ex.: "CVE-2024-12345"
const cveSchema = z
  .string()
  .trim()
  .toUpperCase()
  .regex(/^CVE-\d{4}-\d{4,}$/, "Use o formato CVE-2024-12345")

// Ex.: "2026-12-31"
const dueDateSchema = z.iso.date().transform((value) => new Date(value))

export const findingParamsSchema = z.object({
  projectId: z.uuid(),
  findingId: z.uuid(),
})

// Consulta de possíveis duplicatas (usada pelo formulário antes de salvar).
export const duplicatesQuerySchema = z.object({
  title: titleSchema,
  assetId: z.uuid().optional(),
  cwe: cweSchema.optional(),
  cve: cveSchema.optional(),
})

// Um status ou vários separados por vírgula ("OPEN,IN_PROGRESS"). Vários
// status permitem abrir, a partir do painel, grupos como "pendentes" e
// "encerrados" sem inventar um nome novo para cada grupo.
const statusListSchema = z
  .string()
  .transform((value) => [
    ...new Set(value.split(",").map((item) => item.trim().toUpperCase())),
  ])
  .pipe(z.array(findingStatusSchema).min(1))

export const listFindingsQuerySchema = paginationSchema.extend({
  severity: severitySchema.optional(),
  status: statusListSchema.optional(),
  // Ex.: "A01:2021". Só códigos do catálogo (a edição faz parte do código).
  owaspCategory: owaspSchema.optional(),
  assigneeId: z.uuid().optional(),
  assetId: z.uuid().optional(),
  search: z.string().trim().max(100).optional(),
  // overdue=true: só os vencidos. "false" significa apenas "sem este filtro".
  // (z.coerce.boolean() não serve: transformaria "false" em true.)
  overdue: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
  // staleDays=30: só os abertos há mais de 30 dias.
  staleDays: z.coerce.number().int().min(1).max(365).optional(),
  // archived=true: só os arquivados. Sem o filtro (ou "false"), só os ativos.
  archived: z
    .enum(["true", "false"])
    .transform((value) => value === "true")
    .optional(),
})

// Campos como status, reporterId e projectId NÃO entram aqui de propósito:
// o zod descarta o que não está no schema, e isso evita "mass assignment".
export const createFindingSchema = z.object({
  title: titleSchema,
  description: descriptionSchema,
  severity: severitySchema,
  remediation: remediationSchema.nullable().default(null),
  owaspCategory: owaspSchema.nullable().default(null),
  cwe: cweSchema.nullable().default(null),
  cve: cveSchema.nullable().default(null),
  dueDate: dueDateSchema.nullable().default(null),
  assetId: z.uuid().nullable().default(null),
  assigneeId: z.uuid().nullable().default(null),
})

// Edição parcial. O status NÃO entra aqui: ele muda por um endpoint próprio,
// que também grava o histórico (passo 7).
export const updateFindingSchema = z
  .object({
    title: titleSchema,
    description: descriptionSchema,
    severity: severitySchema,
    remediation: remediationSchema.nullable(),
    owaspCategory: owaspSchema.nullable(),
    cwe: cweSchema.nullable(),
    cve: cveSchema.nullable(),
    dueDate: dueDateSchema.nullable(),
    assetId: z.uuid().nullable(),
    assigneeId: z.uuid().nullable(),
  })
  .partial()
  .refine((data) => Object.keys(data).length > 0, {
    message: "Informe ao menos um campo para atualizar",
  })

// A justificativa é opcional aqui; quando ela é obrigatória depende do status
// de partida, então quem confere é o service (findings.transitions.ts).
export const changeStatusSchema = z.object({
  status: findingStatusSchema,
  note: z.string().trim().min(5).max(1000).optional(),
})

// Arquivar pede o motivo: é ele que explica, depois, por que o achado sumiu
// das listas. Restaurar aceita um comentário opcional.
export const archiveFindingSchema = z.object({
  reason: z.string().trim().min(5).max(1000),
})

export const restoreFindingSchema = z.object({
  note: z.string().trim().min(5).max(1000).optional(),
})

export const listHistoryQuerySchema = paginationSchema
