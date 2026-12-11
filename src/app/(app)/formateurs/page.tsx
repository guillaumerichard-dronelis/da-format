import { EntityListPage } from "@/components/crud/pages";

export default async function Page({ searchParams }: { searchParams: Promise<{ q?: string }> }) {
  const { q } = await searchParams;
  return <EntityListPage kind="trainer" q={q} />;
}
