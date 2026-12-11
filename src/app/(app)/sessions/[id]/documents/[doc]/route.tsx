import { renderToBuffer } from "@react-pdf/renderer";
import type { ReactElement } from "react";
import type { DocumentProps } from "@react-pdf/renderer";
import { getCurrentOrganization } from "@/lib/org";
import { loadSessionForDocuments } from "@/lib/pdf/data";
import {
  AttendanceSheetPdf, CompletionCertificatePdf, ConventionPdf, ConvocationPdf, EndOfTrainingPdf, ProgramPdf,
} from "@/lib/pdf/documents";

export const runtime = "nodejs";

const slug = (t: string) => t.normalize("NFD").replace(/[̀-ͯ]/g, "").replace(/[^a-zA-Z0-9]+/g, "-").replace(/^-|-$/g, "").toLowerCase();

export async function GET(req: Request, { params }: { params: Promise<{ id: string; doc: string }> }) {
  const { id, doc } = await params;
  const url = new URL(req.url);
  const enrollmentId = url.searchParams.get("inscription");
  const companyId = url.searchParams.get("entreprise");

  const org = await getCurrentOrganization();
  const session = await loadSessionForDocuments(id, org.id);
  if (!session) return new Response("Session introuvable", { status: 404 });

  const selected = enrollmentId ? session.enrollments.filter((e) => e.id === enrollmentId) : session.enrollments;
  if (enrollmentId && selected.length === 0) return new Response("Inscription introuvable", { status: 404 });

  let element: ReactElement<DocumentProps>;
  switch (doc) {
    case "programme":
      element = <ProgramPdf session={session} />;
      break;
    case "convention": {
      if (companyId) {
        const enrollments = session.enrollments.filter((e) => e.companyId === companyId);
        const company = enrollments[0]?.company;
        if (!company) return new Response("Aucun stagiaire de cette entreprise", { status: 404 });
        element = <ConventionPdf session={session} client={{ kind: "company", company, enrollments }} />;
      } else if (enrollmentId) {
        element = <ConventionPdf session={session} client={{ kind: "individual", enrollment: selected[0] }} />;
      } else return new Response("Précisez une entreprise ou une inscription", { status: 400 });
      break;
    }
    case "convocation":
      element = <ConvocationPdf session={session} enrollments={selected} />;
      break;
    case "emargement":
      element = <AttendanceSheetPdf session={session} />;
      break;
    case "certificat-realisation":
      element = <CompletionCertificatePdf session={session} enrollments={selected} />;
      break;
    case "attestation":
      element = <EndOfTrainingPdf session={session} enrollments={selected} />;
      break;
    default:
      return new Response("Document inconnu", { status: 404 });
  }
  if (["convocation", "certificat-realisation", "attestation"].includes(doc) && selected.length === 0)
    return new Response("Aucun stagiaire inscrit", { status: 400 });

  const buffer = await renderToBuffer(element);
  const name = `${doc}-${slug(session.program.title)}${enrollmentId && selected[0] ? `-${slug(selected[0].learner.lastName)}` : ""}.pdf`;
  return new Response(new Uint8Array(buffer), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `${url.searchParams.has("telecharger") ? "attachment" : "inline"}; filename="${name}"`,
    },
  });
}
