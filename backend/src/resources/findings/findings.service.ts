import { prisma } from "../../lib/prisma.js"
import { removeFiles } from "../../lib/storage.js"
import { AppError, type ErrorDetail } from "../../utils/AppError.js"
import { daysAgo, startOfToday } from "../../utils/dates.js"
import { omitUndefined } from "../../utils/omitUndefined.js"
import { getSkip, toPaginated } from "../../utils/pagination.js"
import type { PublicUser } from "../auth/auth.types.js"
import { rankDuplicates } from "./findings.duplicates.js"
import {
  assertNoteGiven,
  assertTransitionAllowed,
  OPEN_STATUSES,
} from "./findings.transitions.js"
import { getProjectService } from "../projects/projects.service.js"
import type {
  ArchiveFindingInput,
  ChangeStatusInput,
  CreateFindingInput,
  DuplicatesQuery,
  ListFindingsQuery,
  ListHistoryQuery,
  RestoreFindingInput,
  UpdateFindingInput,
} from "./findings.types.js"

// Dados das relações que o frontend mostra junto do achado.
const findingInclude = {
  asset: { select: { id: true, name: true, type: true } },
  assignee: { select: { id: true, fullname: true } },
  reporter: { select: { id: true, fullname: true } },
  archivedBy: { select: { id: true, fullname: true } },
} as const

// Quem fez a mudança de status, para mostrar no histórico.
const historyInclude = {
  changedBy: { select: { id: true, fullname: true } },
} as const

// O ativo e o responsável precisam pertencer ao MESMO projeto do achado.
// Sem essa checagem, dava para ligar um achado a um ativo de outro projeto.
export async function assertRelationsBelongToProject(
  projectId: string,
  assetId: string | null | undefined,
  assigneeId: string | null | undefined,
): Promise<void> {
  const details: ErrorDetail[] = []

  if (assetId) {
    const asset = await prisma.asset.findUnique({
      where: { id: assetId, projectId },
      select: { id: true },
    })
    if (!asset) {
      details.push({
        field: "assetId",
        message: "Ativo não encontrado neste projeto",
      })
    }
  }

  if (assigneeId) {
    const member = await prisma.projectMember.findUnique({
      where: { projectId_userId: { projectId, userId: assigneeId } },
    })
    if (!member) {
      details.push({
        field: "assigneeId",
        message: "O responsável precisa ser membro do projeto",
      })
    }
  }

  if (details.length > 0) {
    throw new AppError(400, "Dados inválidos", details)
  }
}

// Quantos achados abertos do mesmo ativo são comparados. O limite mantém o
// custo previsível; os mais recentes vêm primeiro.
const DUPLICATE_SCAN_LIMIT = 300

// Procura, entre os achados ABERTOS do mesmo ativo, os que parecem repetir o
// novo. Achados já corrigidos ficam de fora: reaparecer depois de corrigido é
// regressão, não duplicata. Sem ativo, compara só com os que também não têm.
async function findDuplicates(
  projectId: string,
  probe: {
    title: string
    assetId?: string | null | undefined
    cwe?: string | null | undefined
    cve?: string | null | undefined
  },
) {
  const candidates = await prisma.finding.findMany({
    where: {
      projectId,
      assetId: probe.assetId ?? null,
      status: { in: OPEN_STATUSES },
      archivedAt: null,
    },
    select: {
      id: true,
      title: true,
      severity: true,
      status: true,
      cwe: true,
      cve: true,
      createdAt: true,
    },
    orderBy: { createdAt: "desc" },
    take: DUPLICATE_SCAN_LIMIT,
  })

  return rankDuplicates(probe, candidates)
}

export async function findPossibleDuplicatesService(
  projectId: string,
  query: DuplicatesQuery,
) {
  // O ativo informado precisa ser deste projeto (mesma regra do achado).
  await assertRelationsBelongToProject(projectId, query.assetId, undefined)
  return findDuplicates(projectId, query)
}

export async function createFindingService(
  user: PublicUser,
  projectId: string,
  input: CreateFindingInput,
) {
  await assertRelationsBelongToProject(
    projectId,
    input.assetId,
    input.assigneeId,
  )

  // Procura ANTES de criar, para o achado novo não aparecer como duplicata de
  // si mesmo. É só um aviso: o achado é criado do mesmo jeito.
  const possibleDuplicates = await findDuplicates(projectId, input)

  const finding = await prisma.finding.create({
    data: {
      title: input.title,
      description: input.description,
      severity: input.severity,
      remediation: input.remediation,
      owaspCategory: input.owaspCategory,
      cwe: input.cwe,
      cve: input.cve,
      dueDate: input.dueDate,
      projectId,
      assetId: input.assetId,
      assigneeId: input.assigneeId,
      reporterId: user.id,
      // O status nasce OPEN (padrão do banco) e o histórico já registra isso.
      history: {
        create: { changedById: user.id, fromStatus: null, toStatus: "OPEN" },
      },
    },
    include: findingInclude,
  })

  return { ...finding, possibleDuplicates }
}

export async function listFindingsService(
  projectId: string,
  query: ListFindingsQuery,
) {
  const {
    page,
    pageSize,
    severity,
    status,
    owaspCategory,
    assigneeId,
    assetId,
    search,
    overdue,
    staleDays,
    archived,
  } = query

  const where = {
    projectId,
    // Por padrão só os ativos; archived=true mostra só os arquivados.
    archivedAt: archived ? { not: null } : null,
    ...(severity ? { severity } : {}),
    ...(status ? { status: { in: status } } : {}),
    ...(owaspCategory ? { owaspCategory } : {}),
    ...(assigneeId ? { assigneeId } : {}),
    ...(assetId ? { assetId } : {}),
    ...(search ? { title: { contains: search } } : {}),
    // "Vencido" e "parado" valem só para achados abertos, a mesma definição
    // usada nas estatísticas. O AND combina com o filtro de status, se houver.
    ...(overdue || staleDays
      ? {
          AND: [
            { status: { in: OPEN_STATUSES } },
            ...(overdue ? [{ dueDate: { lt: startOfToday() } }] : []),
            ...(staleDays ? [{ createdAt: { lt: daysAgo(staleDays) } }] : []),
          ],
        }
      : {}),
  }

  const [findings, total] = await prisma.$transaction([
    prisma.finding.findMany({
      where,
      include: findingInclude,
      // O enum Severity está declarado do mais grave ao menos grave, então
      // "asc" traz os CRITICAL primeiro. Dentro da mesma severidade, os novos.
      orderBy: [{ severity: "asc" }, { createdAt: "desc" }],
      skip: getSkip(page, pageSize),
      take: pageSize,
    }),
    prisma.finding.count({ where }),
  ])

  return toPaginated(findings, total, page, pageSize)
}

export async function getFindingService(projectId: string, findingId: string) {
  const finding = await prisma.finding.findUnique({
    where: { id: findingId, projectId },
    include: findingInclude,
  })
  if (!finding) {
    throw new AppError(404, "Achado não encontrado")
  }
  return finding
}

export async function updateFindingService(
  projectId: string,
  findingId: string,
  input: UpdateFindingInput,
) {
  await getActiveFindingService(projectId, findingId)
  await assertRelationsBelongToProject(
    projectId,
    input.assetId,
    input.assigneeId,
  )

  // Se o achado não existir nesse projeto, o Prisma lança P2025 (vira 404).
  return prisma.finding.update({
    where: { id: findingId, projectId },
    data: omitUndefined(input),
    include: findingInclude,
  })
}

// Um achado arquivado fica congelado: para editar, mudar o status ou mexer
// nas evidências, é preciso restaurá-lo antes.
export async function getActiveFindingService(
  projectId: string,
  findingId: string,
) {
  const finding = await getFindingService(projectId, findingId)
  if (finding.archivedAt) {
    throw new AppError(
      409,
      "Este achado está arquivado. Restaure-o antes de alterá-lo",
    )
  }
  return finding
}

// Arquivar e restaurar ficam com quem registrou, o dono do projeto e o ADMIN
// (a mesma regra que valia para excluir).
async function assertCanArchive(
  user: PublicUser,
  projectId: string,
  reporterId: string,
): Promise<void> {
  if (user.role === "ADMIN" || reporterId === user.id) return
  const project = await getProjectService(projectId)
  if (project.ownerId !== user.id) {
    throw new AppError(
      403,
      "Só quem registrou o achado, o dono do projeto ou um ADMIN pode arquivá-lo ou restaurá-lo",
    )
  }
}

export async function archiveFindingService(
  user: PublicUser,
  projectId: string,
  findingId: string,
  input: ArchiveFindingInput,
) {
  const finding = await getActiveFindingService(projectId, findingId)
  await assertCanArchive(user, projectId, finding.reporterId)

  // Arquiva e grava no histórico juntos. O "archivedAt: null" no where evita
  // que dois pedidos ao mesmo tempo arquivem duas vezes.
  await prisma.$transaction(async (tx) => {
    const updated = await tx.finding.updateMany({
      where: { id: findingId, projectId, archivedAt: null },
      data: {
        archivedAt: new Date(),
        archivedById: user.id,
        archiveReason: input.reason,
      },
    })
    if (updated.count === 0) {
      throw new AppError(409, "Este achado já foi arquivado")
    }

    await tx.statusHistory.create({
      data: {
        findingId,
        changedById: user.id,
        fromStatus: finding.status,
        toStatus: finding.status,
        note: input.reason,
        action: "ARCHIVED",
      },
    })
  })

  return getFindingService(projectId, findingId)
}

export async function restoreFindingService(
  user: PublicUser,
  projectId: string,
  findingId: string,
  input: RestoreFindingInput,
) {
  const finding = await getFindingService(projectId, findingId)
  if (!finding.archivedAt) {
    throw new AppError(409, "Este achado não está arquivado")
  }
  await assertCanArchive(user, projectId, finding.reporterId)

  await prisma.$transaction(async (tx) => {
    const updated = await tx.finding.updateMany({
      where: { id: findingId, projectId, archivedAt: { not: null } },
      data: { archivedAt: null, archivedById: null, archiveReason: null },
    })
    if (updated.count === 0) {
      throw new AppError(409, "Este achado não está arquivado")
    }

    await tx.statusHistory.create({
      data: {
        findingId,
        changedById: user.id,
        fromStatus: finding.status,
        toStatus: finding.status,
        note: input.note ?? null,
        action: "RESTORED",
      },
    })
  })

  return getFindingService(projectId, findingId)
}

// Excluir de verdade apaga o histórico e as evidências, sem volta. No dia a
// dia, o caminho é arquivar; excluir fica só para o ADMIN. A checagem vem
// depois da busca, para um achado de outro projeto continuar dando 404.
export async function deleteFindingService(
  user: PublicUser,
  projectId: string,
  findingId: string,
): Promise<void> {
  await getFindingService(projectId, findingId)
  if (user.role !== "ADMIN") {
    throw new AppError(
      403,
      "Só um ADMIN pode excluir um achado. Para tirá-lo das listas, arquive",
    )
  }

  // Guarda os nomes dos arquivos antes: o banco apaga as evidências em cascata,
  // e os arquivos no disco precisam ser removidos por nós.
  const evidence = await prisma.evidence.findMany({
    where: { findingId },
    select: { storedName: true },
  })

  await prisma.finding.delete({ where: { id: findingId, projectId } })
  await removeFiles(evidence.map((item) => item.storedName))
}

export async function changeFindingStatusService(
  user: PublicUser,
  projectId: string,
  findingId: string,
  input: ChangeStatusInput,
) {
  const finding = await getActiveFindingService(projectId, findingId)
  const from = finding.status
  const to = input.status

  assertTransitionAllowed(from, to)
  assertNoteGiven(from, to, input.note)

  // Muda o status e grava o histórico juntos: ou os dois acontecem, ou nenhum.
  await prisma.$transaction(async (tx) => {
    // O "status: from" no where evita corrida: se outra pessoa mudou o status
    // depois da nossa leitura, nenhuma linha é atualizada e abortamos.
    const updated = await tx.finding.updateMany({
      where: { id: findingId, projectId, status: from },
      data: { status: to },
    })
    if (updated.count === 0) {
      throw new AppError(
        409,
        "O status do achado mudou enquanto você editava. Atualize e tente de novo",
      )
    }

    await tx.statusHistory.create({
      data: {
        findingId,
        changedById: user.id,
        fromStatus: from,
        toStatus: to,
        note: input.note ?? null,
      },
    })
  })

  return getFindingService(projectId, findingId)
}

export async function listFindingHistoryService(
  projectId: string,
  findingId: string,
  query: ListHistoryQuery,
) {
  const { page, pageSize } = query

  // Garante que o achado é DESTE projeto antes de mostrar o histórico dele.
  await getFindingService(projectId, findingId)

  const where = { findingId }

  const [history, total] = await prisma.$transaction([
    prisma.statusHistory.findMany({
      where,
      include: historyInclude,
      orderBy: { createdAt: "asc" },
      skip: getSkip(page, pageSize),
      take: pageSize,
    }),
    prisma.statusHistory.count({ where }),
  ])

  return toPaginated(history, total, page, pageSize)
}
