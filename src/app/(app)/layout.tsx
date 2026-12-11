import { Sidebar } from "@/components/sidebar";
import { getCurrentOrganization } from "@/lib/org";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const org = await getCurrentOrganization();
  return (
    <div className="flex min-h-screen">
      <Sidebar orgName={org.name} />
      <main className="flex-1 px-8 py-8">{children}</main>
    </div>
  );
}
