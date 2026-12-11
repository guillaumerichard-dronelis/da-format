import { handler, json } from "@/lib/api";

export const GET = handler(async () =>
  json({
    name: "API DA-Format",
    version: "v1",
    endpoints: [
      "GET /api/v1/programs", "GET /api/v1/programs/{id}",
      "GET /api/v1/sessions", "GET /api/v1/sessions/{id}",
      "GET /api/v1/learners", "POST /api/v1/learners", "GET /api/v1/learners/{id}",
      "GET /api/v1/companies", "POST /api/v1/companies", "GET /api/v1/companies/{id}",
      "GET /api/v1/enrollments", "POST /api/v1/enrollments",
      "GET /api/v1/invoices", "GET /api/v1/invoices/{id}",
      "GET /api/v1/opportunities", "POST /api/v1/opportunities",
    ],
  }),
);
