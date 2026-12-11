import { z } from "zod";
import type { CourseModuleKind } from "@prisma/client";

export const moduleKinds: { value: CourseModuleKind; label: string }[] = [
  { value: "TEXT", label: "Chapitre (texte)" },
  { value: "VIDEO", label: "Vidéo" },
  { value: "LINK", label: "Ressource externe" },
  { value: "QUIZ", label: "Quiz" },
];
export const kindLabel = (k: CourseModuleKind) => moduleKinds.find((m) => m.value === k)!.label;

export const questionSchema = z.object({
  text: z.string().trim().min(1, "Chaque question doit avoir un énoncé").max(1000),
  choices: z.array(z.string().trim().min(1, "Réponse vide").max(500)).min(2, "Au moins 2 réponses par question").max(8),
  correct: z.array(z.number().int().min(0)).min(1, "Indiquez au moins une bonne réponse par question"),
});
export const questionsSchema = z.array(questionSchema).min(1, "Ajoutez au moins une question").max(100);
export type QuizQuestion = z.infer<typeof questionSchema>;

export function parseQuestions(raw: unknown): QuizQuestion[] {
  const r = questionsSchema.safeParse(raw);
  return r.success ? r.data : [];
}

/** Score en % : une question est juste si l'ensemble des cases cochées correspond exactement aux bonnes réponses. */
export function grade(questions: QuizQuestion[], answers: number[][]) {
  const results = questions.map((q, i) => {
    const given = [...new Set(answers[i] ?? [])].sort();
    const expected = [...q.correct].sort();
    return given.length === expected.length && given.every((v, k) => v === expected[k]);
  });
  const score = questions.length ? Math.round((results.filter(Boolean).length / questions.length) * 100) : 0;
  return { results, score };
}

/** URL d'intégration pour YouTube et Vimeo ; null pour les autres (lien direct ou balise vidéo). */
export function videoEmbed(url: string): { type: "iframe" | "video" | "link"; src: string } {
  try {
    const u = new URL(url);
    const host = u.hostname.replace(/^www\./, "");
    if (host === "youtube.com" && u.searchParams.get("v")) return { type: "iframe", src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(u.searchParams.get("v")!)}` };
    if (host === "youtu.be") return { type: "iframe", src: `https://www.youtube-nocookie.com/embed/${encodeURIComponent(u.pathname.slice(1))}` };
    if (host === "vimeo.com" && /^\/\d+/.test(u.pathname)) return { type: "iframe", src: `https://player.vimeo.com/video${u.pathname.match(/^\/\d+/)![0]}` };
    if (/\.(mp4|webm|ogg)$/i.test(u.pathname)) return { type: "video", src: url };
  } catch {}
  return { type: "link", src: url };
}

export const isHttpUrl = (s: string) => {
  try {
    const u = new URL(s);
    return u.protocol === "https:" || u.protocol === "http:";
  } catch {
    return false;
  }
};
