export const sessionTypes = [
  { value: "INTER", label: "Inter-entreprises" },
  { value: "INTRA", label: "Intra-entreprise" },
];

export const sessionStatuses = [
  { value: "DRAFT", label: "Brouillon", color: "bg-slate-100 text-slate-600" },
  { value: "PLANNED", label: "Planifiée", color: "bg-sky-100 text-sky-700" },
  { value: "CONFIRMED", label: "Confirmée", color: "bg-brand-100 text-brand-700" },
  { value: "IN_PROGRESS", label: "En cours", color: "bg-amber-100 text-amber-700" },
  { value: "DONE", label: "Terminée", color: "bg-violet-100 text-violet-700" },
  { value: "CANCELLED", label: "Annulée", color: "bg-red-100 text-red-700" },
];

export const enrollmentStatuses = [
  { value: "PRE_REGISTERED", label: "Pré-inscrit" },
  { value: "CONFIRMED", label: "Confirmé" },
  { value: "WAITING_LIST", label: "Liste d'attente" },
  { value: "CANCELLED", label: "Annulé" },
];

export const label = (list: { value: string; label: string }[], v: string) => list.find((x) => x.value === v)?.label ?? v;
