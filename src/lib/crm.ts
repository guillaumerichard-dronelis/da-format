import type { OpportunityStage } from "@prisma/client";

export const stages: { value: OpportunityStage; label: string; color: string }[] = [
  { value: "LEAD", label: "Nouvelle demande", color: "bg-slate-100 text-slate-700" },
  { value: "QUALIFIED", label: "Qualifiée", color: "bg-sky-100 text-sky-800" },
  { value: "PROPOSAL", label: "Proposition envoyée", color: "bg-indigo-100 text-indigo-800" },
  { value: "NEGOTIATION", label: "Négociation", color: "bg-amber-100 text-amber-800" },
  { value: "WON", label: "Gagnée", color: "bg-emerald-100 text-emerald-800" },
  { value: "LOST", label: "Perdue", color: "bg-red-100 text-red-700" },
];

export const stageOf = (v: OpportunityStage) => stages.find((s) => s.value === v)!;
export const OPEN_STAGES: OpportunityStage[] = ["LEAD", "QUALIFIED", "PROPOSAL", "NEGOTIATION"];
export const sources = ["Catalogue en ligne", "Site web", "Recommandation", "Client existant", "Salon / événement", "Prospection", "Autre"];
