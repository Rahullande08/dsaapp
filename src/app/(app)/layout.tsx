import { auth } from "@/lib/auth";
import { AppShell } from "@/components/layout/AppShell";

export default async function WorkspaceLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const session = await auth().catch(() => null);
  return <AppShell userEmail={session?.user?.email}>{children}</AppShell>;
}
