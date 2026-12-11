// Iniciais do nome do projeto, ignorando conectivos curtos ("do", "da").
// "Portal do Aluno" -> "PA".
export function projectInitials(name: string): string {
  const words = name
    .normalize("NFD")
    .replace(/\p{M}/gu, "")
    .split(/[^\p{L}\p{N}]+/u)
    .filter((word) => word.length > 2 || /^\p{Lu}/u.test(word))
  const first = words[0]?.[0] ?? name.trim()[0] ?? "?"
  const second = words.length > 1 ? (words[words.length - 1]?.[0] ?? "") : ""

  return (first + second).toUpperCase()
}

// Quantos tons de identificação existem (ver PROJECT_TONES no componente).
export const PROJECT_TONE_COUNT = 6

// Tom fixo de cada projeto, calculado do id: o mesmo projeto tem sempre o
// mesmo tom, no dashboard e na página dele. Não é aleatório nem indica
// urgência.
export function projectToneIndex(id: string): number {
  let hash = 0
  for (const char of id) hash = (hash * 31 + char.charCodeAt(0)) >>> 0

  return hash % PROJECT_TONE_COUNT
}
