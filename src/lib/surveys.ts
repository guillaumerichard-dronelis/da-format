import type { SurveyType } from "@prisma/client";

export type Question =
  | { id: string; type: "scale"; label: string } // 1 à 5
  | { id: string; type: "yesno"; label: string }
  | { id: string; type: "choice"; label: string; options: string[] }
  | { id: string; type: "text"; label: string; optional?: boolean };

export type Answers = Record<string, string | number>;

export const surveyTypes: { value: SurveyType; label: string; audience: "learner" | "trainer"; title: string; hint: string }[] = [
  { value: "POSITIONING", label: "Positionnement", audience: "learner", title: "Questionnaire de positionnement", hint: "Avant la formation : besoins, niveau, attentes, adaptations." },
  { value: "KNOWLEDGE", label: "Auto-évaluation des acquis", audience: "learner", title: "Auto-évaluation des acquis", hint: "En fin de formation, sur chaque objectif pédagogique." },
  { value: "HOT_SATISFACTION", label: "Satisfaction à chaud", audience: "learner", title: "Évaluation de satisfaction à chaud", hint: "Le dernier jour de la formation." },
  { value: "COLD_SATISFACTION", label: "Évaluation à froid", audience: "learner", title: "Évaluation à froid", hint: "Quelques semaines après : mise en pratique, impact." },
  { value: "TRAINER", label: "Bilan formateur", audience: "trainer", title: "Bilan du formateur", hint: "Retour du formateur sur la session et le groupe." },
];

export const typeInfo = (t: SurveyType) => surveyTypes.find((x) => x.value === t)!;

/** Questionnaires par défaut. Les objectifs de la formation alimentent l'auto-évaluation. */
export function defaultQuestions(type: SurveyType, objectives: string | null): Question[] {
  switch (type) {
    case "POSITIONING":
      return [
        { id: "level", type: "choice", label: "Comment évaluez-vous votre niveau actuel sur le sujet ?", options: ["Débutant", "Notions", "Intermédiaire", "Avancé"] },
        { id: "expectations", type: "text", label: "Quelles sont vos attentes pour cette formation ?" },
        { id: "context", type: "text", label: "Dans quel contexte professionnel allez-vous utiliser ces compétences ?", optional: true },
        { id: "prereq", type: "yesno", label: "Pensez-vous disposer des prérequis indiqués dans le programme ?" },
        { id: "adaptation", type: "text", label: "Avez-vous besoin d'adaptations (handicap, contraintes) ? Précisez si oui.", optional: true },
      ];
    case "KNOWLEDGE": {
      const objs = (objectives ?? "").split(/\r?\n/).map((l) => l.replace(/^[-•\s]+/, "").trim()).filter(Boolean);
      return [
        ...objs.map((o, i) => ({ id: `obj${i + 1}`, type: "scale" as const, label: `Je suis capable de : ${o}` })),
        ...(objs.length ? [] : [{ id: "global", type: "scale" as const, label: "J'ai atteint les objectifs de la formation" }]),
        { id: "comment", type: "text", label: "Commentaire", optional: true },
      ];
    }
    case "HOT_SATISFACTION":
      return [
        { id: "global", type: "scale", label: "Satisfaction globale" },
        { id: "objectives", type: "scale", label: "Les objectifs annoncés ont été atteints" },
        { id: "content", type: "scale", label: "Qualité du contenu" },
        { id: "trainer", type: "scale", label: "Pédagogie du formateur" },
        { id: "organisation", type: "scale", label: "Organisation et conditions matérielles" },
        { id: "recommend", type: "yesno", label: "Recommanderiez-vous cette formation ?" },
        { id: "best", type: "text", label: "Ce que vous avez le plus apprécié", optional: true },
        { id: "improve", type: "text", label: "Vos suggestions d'amélioration", optional: true },
      ];
    case "COLD_SATISFACTION":
      return [
        { id: "applied", type: "scale", label: "J'ai pu mettre en pratique ce que j'ai appris" },
        { id: "impact", type: "scale", label: "La formation a eu un impact positif sur mon travail" },
        { id: "useful", type: "scale", label: "Avec le recul, la formation m'a été utile" },
        { id: "needs", type: "text", label: "Avez-vous de nouveaux besoins de formation ?", optional: true },
      ];
    case "TRAINER":
      return [
        { id: "group", type: "scale", label: "Dynamique et implication du groupe" },
        { id: "level", type: "scale", label: "Adéquation du niveau des stagiaires au programme" },
        { id: "logistics", type: "scale", label: "Conditions matérielles et logistiques" },
        { id: "objectives", type: "yesno", label: "Les objectifs ont-ils été atteints par le groupe ?" },
        { id: "remarks", type: "text", label: "Remarques et points d'amélioration", optional: true },
      ];
    default:
      return [{ id: "comment", type: "text", label: "Commentaire" }];
  }
}

/** Contrôle des réponses envoyées par rapport aux questions. */
export function parseAnswers(questions: Question[], formData: FormData): { answers?: Answers; error?: string } {
  const answers: Answers = {};
  for (const q of questions) {
    const raw = String(formData.get(q.id) ?? "").trim();
    if (!raw) {
      if (q.type === "text" && q.optional) continue;
      return { error: `Merci de répondre à : « ${q.label} »` };
    }
    if (q.type === "scale") {
      const n = Number(raw);
      if (!Number.isInteger(n) || n < 1 || n > 5) return { error: "Note invalide" };
      answers[q.id] = n;
    } else if (q.type === "yesno") {
      if (raw !== "oui" && raw !== "non") return { error: "Réponse invalide" };
      answers[q.id] = raw;
    } else if (q.type === "choice") {
      if (!q.options.includes(raw)) return { error: "Réponse invalide" };
      answers[q.id] = raw;
    } else answers[q.id] = raw.slice(0, 2000);
  }
  return { answers };
}

export type QuestionStats =
  | { q: Question; kind: "scale"; average: number | null; count: number; distribution: number[] }
  | { q: Question; kind: "counts"; counts: Record<string, number>; count: number }
  | { q: Question; kind: "text"; texts: string[] };

export function stats(questions: Question[], responses: Answers[]): QuestionStats[] {
  return questions.map((q) => {
    const vals = responses.map((r) => r[q.id]).filter((v) => v !== undefined && v !== "");
    if (q.type === "scale") {
      const nums = vals.map(Number);
      const distribution = [1, 2, 3, 4, 5].map((n) => nums.filter((x) => x === n).length);
      return { q, kind: "scale", count: nums.length, distribution, average: nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null };
    }
    if (q.type === "yesno" || q.type === "choice") {
      const counts: Record<string, number> = {};
      for (const v of vals) counts[String(v)] = (counts[String(v)] ?? 0) + 1;
      return { q, kind: "counts", counts, count: vals.length };
    }
    return { q, kind: "text", texts: vals.map(String) };
  });
}

/** Moyenne globale (sur 5) des questions à échelle d'un ensemble de réponses. */
export function overallScore(questions: Question[], responses: Answers[]) {
  const nums = responses.flatMap((r) => questions.filter((q) => q.type === "scale").map((q) => Number(r[q.id])).filter((n) => n >= 1));
  return nums.length ? nums.reduce((a, b) => a + b, 0) / nums.length : null;
}
