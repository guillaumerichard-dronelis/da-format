import { sessionStatuses } from "@/lib/session-labels";

export function StatusBadge({ status }: { status: string }) {
  const s = sessionStatuses.find((x) => x.value === status);
  return <span className={`rounded-full px-2 py-0.5 text-xs ${s?.color ?? ""}`}>{s?.label ?? status}</span>;
}
