import { renderToBuffer, type DocumentProps } from "@react-pdf/renderer";
import type { ReactElement } from "react";
import { currentClient } from "@/lib/client-scope";
import { loadSessionForDocuments } from "@/lib/pdf/data";
import { AttendanceSheetPdf, CompletionCertificatePdf, ConventionPdf, ConvocationPdf, EndOfTrainingPdf, ProgramPdf } from "@/lib/pdf/documents";

export const runtime = "nodejs";

/** Documents d'une session, limités aux stagiaires de l'entreprise connectée. */
export async function GET(_: Request, { params }: { params: Promise<{ sessionId: string; doc: string }> }) {
  const c = await currentClient();
  if (!c) return new Response("Accès refusé", { status: 403 });
  const { sessionId, doc } = await params;
  const full = await loadSessionForDocuments(sessionId, c.organizationId);
  const mine = full?.enrollments.filter((e) => e.companyId === c.companyId) ?? [];
  if (!full || mine.length === 0 || full.status === "CANCELLED") return new Response("Introuvable", { status: 404 });
  // On ne transmet jamais au PDF les stagiaires d'autres entreprises.
  const session = { ...full, enrollments: mine };
  const now = new Date();
  const started = session.slots.some((s) => s.startsAt <= now);
  const ended = session.endDate !== null && session.endDate < now;

  let el: ReactElement<DocumentProps>;
  if (doc === "programme") el = <ProgramPdf session={session} />;
  else if (doc === "convention") el = <ConventionPdf session={session} client={{ kind: "company", company: mine[0].company!, enrollments: mine }} />;
  else if (doc === "convocation") el = <ConvocationPdf session={session} enrollments={mine} />;
  else if (doc === "emargement" && started) el = <AttendanceSheetPdf session={session} />;
  else if (doc === "certificat-realisation" && ended) el = <CompletionCertificatePdf session={session} enrollments={mine} />;
  else if (doc === "attestation" && ended) el = <EndOfTrainingPdf session={session} enrollments={mine} />;
  else return new Response("Document indisponible", { status: 404 });

  const buffer = await renderToBuffer(el);
  return new Response(new Uint8Array(buffer), { headers: { "Content-Type": "application/pdf", "Content-Disposition": `inline; filename="${doc}.pdf"` } });
}
