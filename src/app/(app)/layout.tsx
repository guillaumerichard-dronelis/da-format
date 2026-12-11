import { Sidebar } from "@/components/sidebar";
import { requireUser, STAFF_ROLES } from "@/lib/auth";

export const dynamic = "force-dynamic";

export default async function AppLayout({ children }: { children: React.ReactNode }) {
  const user = await requireUser(STAFF_ROLES);
  return (
    <div className="flex min-h-screen">
      <Sidebar orgName={user.organization.name} userName={user.name} isAdmin={user.role === "ADMIN"} />
      <main className="flex-1 px-8 py-8">{children}</main>
    </div>
  );
}
