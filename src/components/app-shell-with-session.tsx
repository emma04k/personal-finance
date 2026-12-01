import { getServerSession } from "next-auth";
import type { ReactNode } from "react";
import { authOptions } from "@/auth";
import { AppShell } from "@/components/app-shell";
import type { SafeSession } from "@/modules/auth/domain/session";

export async function AppShellWithSession({
  activeHref,
  children,
}: {
  readonly activeHref?: string;
  readonly children?: ReactNode;
}) {
  const session = (await getServerSession(authOptions)) as SafeSession | null;
  const viewer = session?.user
    ? { name: session.user.name, email: session.user.email }
    : undefined;

  return (
    <AppShell activeHref={activeHref} viewer={viewer}>
      {children}
    </AppShell>
  );
}
