export function formatEuros(value: unknown) {
  if (value === null || value === undefined) return "—";
  return new Intl.NumberFormat("fr-FR", { style: "currency", currency: "EUR" }).format(Number(value));
}

export function formatHours(value: unknown) {
  if (value === null || value === undefined) return "—";
  return `${Number(value).toLocaleString("fr-FR")} h`;
}

export function formatDate(value: Date | null | undefined) {
  if (!value) return "—";
  return new Intl.DateTimeFormat("fr-FR", { dateStyle: "medium" }).format(value);
}
