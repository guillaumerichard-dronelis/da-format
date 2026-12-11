import { formatEuros } from "@/lib/format";
import { lineTotal, totals } from "@/lib/billing";

type Line = { id: string; label: string; quantity: unknown; unitPrice: unknown; vatRate: unknown };

export function LinesTable({ lines, vatExempt, onDelete }: { lines: Line[]; vatExempt: boolean; onDelete?: (lineId: string) => () => Promise<void> }) {
  const t = totals(lines, vatExempt);
  return (
    <table className="w-full text-sm">
      <thead className="text-left text-slate-500">
        <tr>
          <th className="py-2 font-medium">Désignation</th>
          <th className="py-2 text-right font-medium">Qté</th>
          <th className="py-2 text-right font-medium">Prix unitaire HT</th>
          {!vatExempt && <th className="py-2 text-right font-medium">TVA</th>}
          <th className="py-2 text-right font-medium">Total HT</th>
          {onDelete && <th />}
        </tr>
      </thead>
      <tbody>
        {lines.map((l) => (
          <tr key={l.id} className="border-t border-slate-100">
            <td className="py-2 pr-4">{l.label}</td>
            <td className="py-2 text-right">{Number(l.quantity).toLocaleString("fr-FR")}</td>
            <td className="py-2 text-right">{formatEuros(l.unitPrice)}</td>
            {!vatExempt && <td className="py-2 text-right">{Number(l.vatRate).toLocaleString("fr-FR")} %</td>}
            <td className="py-2 text-right">{formatEuros(lineTotal(l))}</td>
            {onDelete && (
              <td className="py-2 text-right">
                <form action={onDelete(l.id)}><button className="text-xs text-red-600 hover:underline">Retirer</button></form>
              </td>
            )}
          </tr>
        ))}
        {lines.length === 0 && <tr><td colSpan={6} className="py-3 text-slate-500">Aucune ligne.</td></tr>}
      </tbody>
      <tfoot className="border-t border-slate-300">
        <tr><td colSpan={vatExempt ? 3 : 4} className="py-1 text-right">Total HT</td><td className="py-1 text-right font-medium">{formatEuros(t.ht)}</td></tr>
        <tr><td colSpan={vatExempt ? 3 : 4} className="py-1 text-right">TVA</td><td className="py-1 text-right">{vatExempt ? "Exonérée" : formatEuros(t.vat)}</td></tr>
        <tr><td colSpan={vatExempt ? 3 : 4} className="py-1 text-right font-semibold">Total TTC</td><td className="py-1 text-right font-semibold">{formatEuros(t.ttc)}</td></tr>
      </tfoot>
    </table>
  );
}
