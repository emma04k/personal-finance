import { getServerSession } from "next-auth";
import type { ReactNode } from "react";
import { authOptions } from "@/auth";
import { AppShell } from "@/components/app-shell";
import type { QuickAddTransactionData } from "@/components/quick-add-transaction-form";
import {
  AuthenticationRequiredError,
  UserNotActiveError,
} from "@/modules/auth/application/ownership-context";
import { requireCurrentOwnershipContext } from "@/modules/auth/application/current-ownership-context";
import {
  DEFAULT_BUDGET_TIME_ZONE,
  selectDisplayedBudgetPeriod,
} from "@/modules/budget/application/default-budget-period";
import { PrismaOwnedPlanningRepository } from "@/modules/budget/infrastructure/prisma-owned-planning-repository";
import type { SafeSession } from "@/modules/auth/domain/session";
import { prisma } from "@/lib/prisma";

export async function AppShellWithSession({
  activeHref,
  children,
}: {
  readonly activeHref?: string;
  readonly children?: ReactNode;
}) {
  const [session, quickAdd] = await Promise.all([
    getServerSession(authOptions) as Promise<SafeSession | null>,
    loadQuickAddTransactionData(),
  ]);
  const viewer = session?.user
    ? { name: session.user.name, email: session.user.email }
    : undefined;

  return (
    <AppShell activeHref={activeHref} quickAdd={quickAdd} viewer={viewer}>
      {children}
    </AppShell>
  );
}

async function loadQuickAddTransactionData(): Promise<QuickAddTransactionData | undefined> {
  try {
    const owner = await requireCurrentOwnershipContext();
    const repository = new PrismaOwnedPlanningRepository(prisma);
    const [periods, categories] = await Promise.all([
      repository.listPeriodsForOwner(owner.userId),
      repository.listActiveCategoriesForOwner(owner.userId),
    ]);
    const currentPeriod = selectDisplayedBudgetPeriod({
      periods,
      now: new Date(),
      timeZone: DEFAULT_BUDGET_TIME_ZONE,
    });

    return {
      currentPeriod: currentPeriod
        ? {
            id: currentPeriod.id,
            monthStart: currentPeriod.monthStart,
            currencyCode: currentPeriod.currencyCode,
          }
        : undefined,
      categories: categories.map((category) => ({
        id: category.id,
        name: category.name,
        type: category.type,
      })),
    };
  } catch (error) {
    if (
      error instanceof AuthenticationRequiredError ||
      error instanceof UserNotActiveError
    ) {
      return undefined;
    }

    throw error;
  }
}
