import type { Role } from "@/features/auth/types"

// O que cada papel pode fazer, nas regras do back. Aparece na troca de papel,
// para o ADMIN saber o que está concedendo.
export const ROLE_HINTS: Record<Role, string> = {
  ADMIN: "Vê e gerencia todos os projetos e a área de usuários.",
  ANALYST:
    "Cria projetos e registra e edita achados nos projetos de que participa.",
  VIEWER: "Só consulta os projetos de que participa.",
}
