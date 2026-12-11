export function Badge({ list, value }: { list: { value: string; label: string; color: string }[]; value: string }) {
  const s = list.find((x) => x.value === value);
  return <span className={`rounded-full px-2 py-0.5 text-xs ${s?.color ?? ""}`}>{s?.label ?? value}</span>;
}
