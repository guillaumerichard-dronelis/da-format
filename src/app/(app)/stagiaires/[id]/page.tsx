import { EntityEditPage } from "@/components/crud/pages";

export default async function Page({ params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  return <EntityEditPage kind="learner" id={id} />;
}
