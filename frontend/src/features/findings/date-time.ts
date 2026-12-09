// Data e hora de um registro (criação, mudança), no fuso de quem está vendo.
// O prazo do achado é outra coisa: é só um dia, e fica em due-date.ts.
const dateTimeFormat = new Intl.DateTimeFormat("pt-BR", {
  dateStyle: "short",
  timeStyle: "short",
})

export function formatDateTime(value: string): string {
  return dateTimeFormat.format(new Date(value))
}
