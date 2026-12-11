import Link from "next/link";
import { db } from "@/lib/db";
import { requireUser } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { WEBHOOK_EVENTS } from "@/lib/webhooks";
import { ApiKeyForm, WebhookForm } from "./forms";
import { createApiKey, createWebhook, deleteWebhook, revokeApiKey, testWebhook, toggleWebhook } from "./actions";

const endpoints: [string, string][] = [
  ["GET /api/v1/programs", "Formations (filtre ?published=true)"],
  ["GET /api/v1/sessions", "Sessions avec créneaux, formateurs et nombre d'inscrits (filtres ?programId, ?from=AAAA-MM-JJ)"],
  ["GET | POST /api/v1/learners", "Stagiaires (filtres ?email, ?companyId)"],
  ["GET | POST /api/v1/companies", "Entreprises (filtre ?siret)"],
  ["GET | POST /api/v1/enrollments", "Inscriptions : POST { sessionId, learnerId, funderId?, fundedAmount? }"],
  ["GET /api/v1/invoices", "Factures et avoirs avec totaux, paiements et solde (filtres ?status, ?companyId)"],
  ["GET | POST /api/v1/opportunities", "Opportunités CRM (POST depuis un site ou un formulaire externe)"],
];

export default async function ApiSettingsPage() {
  const user = await requireUser(["ADMIN"]);
  const orgId = user.organizationId;
  const [keys, hooks, deliveries] = await Promise.all([
    db.apiKey.findMany({ where: { organizationId: orgId }, orderBy: { createdAt: "desc" } }),
    db.webhook.findMany({ where: { organizationId: orgId }, orderBy: { createdAt: "asc" } }),
    db.webhookDelivery.findMany({ where: { webhook: { organizationId: orgId } }, orderBy: { createdAt: "desc" }, take: 20, include: { webhook: { select: { url: true } } } }),
  ]);
  const small = "text-xs hover:underline";
  return (
    <div className="space-y-10">
      <div>
        <Link href="/parametres" className="text-sm text-slate-500 hover:underline">← Paramètres</Link>
        <h1 className="mt-1 text-2xl font-semibold">API et webhooks</h1>
        <p className="mt-1 text-sm text-slate-500">Connectez DA-Format à votre site, à votre outil comptable ou à un outil d&apos;automatisation (Make, Zapier, n8n).</p>
      </div>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Clés d&apos;API</h2>
        <ApiKeyForm action={createApiKey} />
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white text-sm">
          {keys.length === 0 && <li className="p-3 text-slate-500">Aucune clé.</li>}
          {keys.map((k) => (
            <li key={k.id} className="flex items-center gap-3 p-3">
              <span className="flex-1 font-medium">{k.name}</span>
              <code className="text-xs text-slate-500">{k.prefix}…</code>
              <span className="text-xs text-slate-500">créée le {formatDate(k.createdAt)} · {k.lastUsedAt ? `utilisée le ${formatDate(k.lastUsedAt)}` : "jamais utilisée"}</span>
              {k.revokedAt ? <span className="text-xs text-red-600">révoquée</span> : (
                <form action={revokeApiKey.bind(null, k.id)}><button className={`${small} text-red-600`}>Révoquer</button></form>
              )}
            </li>
          ))}
        </ul>
        <details className="rounded-lg border border-slate-200 bg-white p-4 text-sm">
          <summary className="cursor-pointer font-medium">Documentation rapide</summary>
          <div className="mt-3 space-y-3">
            <p>Authentification : en-tête <code>Authorization: Bearer &lt;clé&gt;</code>. Réponses en JSON, 120 requêtes par minute et par clé.</p>
            <p>Pagination : <code>?limit=50</code> (100 au maximum), puis <code>?cursor=&lt;nextCursor&gt;</code>.</p>
            <table className="w-full">
              <tbody>
                {endpoints.map(([e, d]) => (
                  <tr key={e} className="border-t border-slate-100"><td className="py-1.5 pr-4 font-mono text-xs">{e}</td><td>{d}</td></tr>
                ))}
              </tbody>
            </table>
            <pre className="overflow-x-auto rounded bg-slate-900 p-3 text-xs text-slate-100">{`curl -H "Authorization: Bearer daf_..." https://<votre-domaine>/api/v1/sessions?from=2027-01-01`}</pre>
          </div>
        </details>
      </section>

      <section className="space-y-3">
        <h2 className="text-lg font-semibold">Webhooks</h2>
        <p className="text-sm text-slate-500">
          DA-Format envoie un POST JSON à chaque événement choisi. Chaque envoi est signé : <code>X-DAF-Signature = sha256=HMAC(secret, X-DAF-Timestamp + &quot;.&quot; + corps)</code>.
        </p>
        <WebhookForm action={createWebhook} events={[...WEBHOOK_EVENTS]} />
        <ul className="divide-y divide-slate-100 rounded-lg border border-slate-200 bg-white text-sm">
          {hooks.length === 0 && <li className="p-3 text-slate-500">Aucun webhook.</li>}
          {hooks.map((h) => (
            <li key={h.id} className="flex flex-wrap items-center gap-3 p-3">
              <span className={`flex-1 break-all font-mono text-xs ${h.isActive ? "" : "text-slate-400 line-through"}`}>{h.url}</span>
              <span className="text-xs text-slate-500">{h.events.join(", ")}</span>
              <form action={testWebhook.bind(null, h.id)}><button className={`${small} text-brand-700`}>Tester</button></form>
              <form action={toggleWebhook.bind(null, h.id)}><button className={`${small} text-slate-600`}>{h.isActive ? "Désactiver" : "Activer"}</button></form>
              <form action={deleteWebhook.bind(null, h.id)}><button className={`${small} text-red-600`}>Supprimer</button></form>
            </li>
          ))}
        </ul>
        {deliveries.length > 0 && (
          <div className="overflow-hidden rounded-lg border border-slate-200 bg-white">
            <table className="w-full text-sm">
              <thead className="bg-slate-50 text-left text-slate-500">
                <tr><th className="px-3 py-2 font-normal">Date</th><th className="font-normal">Événement</th><th className="font-normal">Destination</th><th className="font-normal">Résultat</th></tr>
              </thead>
              <tbody>
                {deliveries.map((d) => (
                  <tr key={d.id} className="border-t border-slate-100">
                    <td className="px-3 py-1.5 text-xs">{d.createdAt.toLocaleString("fr-FR", { timeZone: "Europe/Paris", dateStyle: "short", timeStyle: "medium" })}</td>
                    <td className="font-mono text-xs">{d.event}</td>
                    <td className="max-w-xs truncate font-mono text-xs">{d.webhook.url}</td>
                    <td className={`text-xs ${d.error ? "text-red-600" : "text-emerald-700"}`}>
                      {d.statusCode ?? "—"} {d.error ?? "OK"}{d.durationMs !== null && ` · ${d.durationMs} ms`}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </section>
    </div>
  );
}
