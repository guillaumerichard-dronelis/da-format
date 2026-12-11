import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import type { ReactElement } from "react";
import { db } from "@/lib/db";
import { getCurrentUser } from "@/lib/auth";
import { loadSessionForDocuments } from "@/lib/pdf/data";
import { CompletionCertificatePdf, ConvocationPdf, EndOfTrainingPdf, ProgramPdf } from "@/lib/pdf/documents";

export const runtime = "nodejs";

/** Documents accessibles au stagiaire, uniquement pour ses propres inscriptions. */
export async function GET(_: Request, { params }: { params: Promise<{ enrollmentId: string; doc: string }> }) {
  const { enrollmentId, doc } = await params;
  const user = await getCurrentUser();
  if (!user || user.role !== "LEARNER" || !user.learnerId) return new Response("Accès refusé", { status: 403 });
  const enrollment = await db.enrollment.findFirst({ where: { id: enrollmentId, learnerId: user.learnerId } });
  if (!enrollment) return new Response("Introuvable", { status: 404 });
  const session = await loadSessionForDocuments(enrollment.sessionId, user.organizationId);
  const mine = session?.enrollments.filter((e) => e.id === enrollmentId) ?? [];
  if (!session || mine.length === 0) return new Response("Introuvable", { status: 404 });
  const ended = session.endDate !== null && session.endDate < new Date();

  let el: ReactElement<DocumentProps>;
  if (doc === "programme") el = <ProgramPdf session={session} />;
  else if (doc === "convocation") el = <ConvocationPdf session={session} enrollments={mine} />;
  else if (doc === "certificat-realisation" && ended) el = <CompletionCertificatePdf session={session} enrollments={mine} />;
  else if (doc === "attestation" && ended) el = <EndOfTrainingPdf session={session} enrollments={mine} />;
  else return new Response("Document indisponible", { status: 404 });

  const buffer = await renderToBuffer(el);
  return new Response(new Uint8Array(buffer), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${doc}.pdf"` } });
}
