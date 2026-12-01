import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const debtsPagePath = resolve("src/app/debts/page.tsx");
const debtsStatePath = resolve("src/app/debts/debt-account-list-state.ts");
const debtRepositoryPath = resolve("src/modules/debt/application/owned-debt-account-repository.ts");
const prismaDebtRepositoryPath = resolve("src/modules/debt/infrastructure/prisma-owned-debt-account-repository.ts");
const debtWorkflowPath = resolve("src/modules/debt/application/debt-account-workflow.ts");
const debtsActionsPath = resolve("src/app/debts/actions.ts");
const debtAccountFormPath = resolve("src/app/debts/debt-account-form.tsx");
const debtAccountEditFormPath = resolve("src/app/debts/debt-account-edit-form.tsx");
const debtAccountArchiveFormPath = resolve("src/app/debts/debt-account-archive-form.tsx");
const debtsRoutePath = resolve("src/app/debts/route.ts");
const stylesheetPath = resolve("src/app/globals.css");

function source(path: string) {
  return readFileSync(path, "utf8").replaceAll("\r\n", "\n");
}

function declarationBlock(selector: string) {
  const stylesheet = source(stylesheetPath);
  const escapedSelector = selector.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
  const match = stylesheet.match(new RegExp(`${escapedSelector}\\s*\\{([^}]+)\\}`));

  expect(match, `Missing CSS rule for ${selector}`).not.toBeNull();
  return match![1];
}

describe("debt diagnostic foundation page contract", () => {
  it("replaces the generic placeholder with an AppShell debt diagnostic foundation page", () => {
    expect(existsSync(debtsPagePath)).toBe(true);
    const page = source(debtsPagePath);

    expect(page).not.toMatch(/PhasePlaceholder/);
    expect(page).toMatch(/<AppShellWithSession activeHref="\/debts">/);
    expect(page).toMatch(/aria-labelledby="debt-diagnostic-heading"/);
    expect(page).toMatch(/id="debt-diagnostic-heading">Debt diagnostic<\/h1>/);
    expect(page).toMatch(/monthly debt payments divided by monthly income/i);
    expect(page).toMatch(/descriptive signal, not financial advice/i);
  });

  it("renders all four labels from the deterministic debt band model", () => {
    const page = source(debtsPagePath);

    expect(page).toMatch(/import type \{ DebtBand \} from "@\/modules\/debt\/domain\/debt-diagnostic"/);
    expect(page).toMatch(/debtDiagnosticBands/);
    expect(page).toMatch(/band:\s*"stable"[\s\S]*label:\s*"Stable \/ ideal"/);
    expect(page).toMatch(/band:\s*"watch"[\s\S]*label:\s*"Watch \/ caution"/);
    expect(page).toMatch(/band:\s*"strained"[\s\S]*label:\s*"Strained \/ capacity exceeded"/);
    expect(page).toMatch(/band:\s*"critical"[\s\S]*label:\s*"Critical \/ over-indebted"/);
    expect(page).toMatch(/readonly band: DebtBand/);
    expect(page).toMatch(/aria-label="Debt diagnostic bands"/);
  });

  it("shows an accessible authenticated empty state without implying a calculation ran", () => {
    const page = source(debtsPagePath);

    expect(page).toMatch(/className="debt-empty-state" role="status"/);
    expect(page).toMatch(/aria-labelledby="debt-empty-heading"/);
    expect(page).toMatch(/No debt accounts are configured yet\./);
    expect(page).toMatch(/This page did not run a debt calculation\./);
    expect(page).toMatch(/Use the account form to add balances for review here\./i);
    expect(page).not.toMatch(/calculated diagnostic|calculated result|your level is/i);
  });

  it("renders an authenticated debt account create form without accepting a client owner id", () => {
    expect(existsSync(debtsActionsPath)).toBe(true);
    expect(existsSync(debtAccountFormPath)).toBe(true);
    const page = source(debtsPagePath);
    const form = source(debtAccountFormPath);
    const actions = source(debtsActionsPath);
    const workflow = source(debtWorkflowPath);

    expect(page).toMatch(/<DebtAccountForm \/>/);
    expect(form).toMatch(/useActionState\(\s*createDebtAccountAction,\s*initialDebtAccountActionState,?\s*\)/);
    expect(form).toMatch(/name="name"/);
    expect(form).toMatch(/name="creditorName"/);
    expect(form).toMatch(/name="currentBalance"/);
    expect(form).toMatch(/name="defaultRequiredPayment"/);
    expect(form).toMatch(/name="currencyCode"/);
    const moneyPattern = "(0|[1-9][0-9]*)(\\.[0-9]+)?";
    expect(form).toContain(`pattern="${moneyPattern}"`);
    expect(new RegExp(`^(?:${moneyPattern})$`).test("0.50")).toBe(true);
    expect(new RegExp(`^(?:${moneyPattern})$`).test("0.00")).toBe(true);
    expect(form).not.toMatch(/name="userId"|name="debtAccountId"/);
    expect(actions).toMatch(/requireCurrentOwnershipContext\(\)/);
    expect(workflow).toMatch(/createDebtAccountForOwner\(owner\.userId/);
    expect(actions).not.toMatch(/formData\.get\(["']userId["']\)/);
  });

  it("loads debt accounts server-side from the authenticated owner context", () => {
    const page = source(debtsPagePath);
    const state = source(debtsStatePath);

    expect(page).toMatch(/export default async function DebtsPage/);
    expect(page).toMatch(/loadDebtAccountListState\(\)/);
    expect(state).toMatch(/requireCurrentOwnershipContext/);
    expect(state).toMatch(/new PrismaOwnedDebtAccountRepository\(prisma\)/);
    expect(state).toMatch(/listActiveDebtAccountsForOwner\(owner\.userId\)/);
    expect(state).toMatch(/status:\s*"authentication-required"/);
  });

  it("renders persisted active account cards with safe formatted fields", () => {
    const page = source(debtsPagePath);

    expect(page).toMatch(/accounts\.map\(\(account\)/);
    expect(page).toMatch(/className="debt-account-card"/);
    expect(page).toMatch(/account\.name/);
    expect(page).toMatch(/account\.creditorName/);
    expect(page).toMatch(/formatCurrencyMinorUnits\(account\.currentBalanceMinor, account\.currencyCode\)/);
    expect(page).toMatch(/formatCurrencyMinorUnits\(account\.defaultRequiredPaymentMinor, account\.currencyCode\)/);
    expect(page).toMatch(/formatDebtAccountStatus\(account\.status\)/);
    expect(page).not.toMatch(/parseFloat|Number\(|toFixed\(|Math\.round\(/);
  });

  it("provides an owner-scoped edit form for each active account without accepting client owner ids", () => {
    expect(existsSync(debtAccountEditFormPath)).toBe(true);
    const page = source(debtsPagePath);
    const editForm = source(debtAccountEditFormPath);
    const actions = source(debtsActionsPath);
    const workflow = source(debtWorkflowPath);

    expect(page).toMatch(/<DebtAccountEditForm account=\{toDebtAccountEditFormAccount\(account\)\} \/>/);
    expect(page).not.toMatch(/<DebtAccountEditForm account=\{account\} \/>/);
    expect(page).toMatch(/function toDebtAccountEditFormAccount\(account: OwnedDebtAccount\): DebtAccountEditFormAccount/);
    expect(page).toMatch(/id: account\.id,[\s\S]*currencyCode: account\.currencyCode/);
    expect(editForm).toMatch(/useActionState\(\s*updateDebtAccountAction,\s*initialDebtAccountActionState,?\s*\)/);
    expect(editForm).toMatch(/export type DebtAccountEditFormAccount = Pick<[\s\S]*"currencyCode"[\s\S]*>;/);
    expect(editForm).not.toMatch(/export function DebtAccountEditForm\(\{ account \}: \{ readonly account: OwnedDebtAccount \}\)/);
    expect(editForm).toMatch(/name="debtAccountId"/);
    expect(editForm).toMatch(/value=\{account\.id\}/);
    expect(editForm).toMatch(/name="name"/);
    expect(editForm).toMatch(/name="creditorName"/);
    expect(editForm).toMatch(/name="currentBalance"/);
    expect(editForm).toMatch(/name="defaultRequiredPayment"/);
    expect(editForm).toMatch(/name="currencyCode"/);
    const moneyPattern = "(0|[1-9][0-9]*)(\\.[0-9]+)?";
    expect(editForm).toContain(`pattern="${moneyPattern}"`);
    expect(new RegExp(`^(?:${moneyPattern})$`).test("0.50")).toBe(true);
    expect(new RegExp(`^(?:${moneyPattern})$`).test("0.00")).toBe(true);
    expect(editForm).not.toMatch(/name="userId"/);
    expect(actions).toMatch(/updateDebtAccountAction/);
    expect(actions).toMatch(/requireCurrentOwnershipContext\(\)/);
    expect(actions).toMatch(/formData\.get\("debtAccountId"\)/);
    expect(actions).not.toMatch(/formData\.get\(["']userId["']\)/);
    expect(workflow).toMatch(/updateDebtAccountForOwner\(owner\.userId, debtAccountId/);
  });

  it("provides an owner-scoped archive form for active accounts without accepting client owner ids", () => {
    expect(existsSync(debtAccountArchiveFormPath)).toBe(true);
    const page = source(debtsPagePath);
    const archiveForm = source(debtAccountArchiveFormPath);
    const actions = source(debtsActionsPath);
    const workflow = source(debtWorkflowPath);
    const prismaRepository = source(prismaDebtRepositoryPath);

    expect(page).toMatch(/<DebtAccountArchiveForm account=\{toDebtAccountArchiveFormAccount\(account\)\} \/>/);
    expect(page).toMatch(/function toDebtAccountArchiveFormAccount\(account: OwnedDebtAccount\): DebtAccountArchiveFormAccount/);
    expect(page).toMatch(/id: account\.id,[\s\S]*name: account\.name/);
    expect(archiveForm).toMatch(/useActionState\(\s*archiveDebtAccountAction,\s*initialDebtAccountActionState,?\s*\)/);
    expect(archiveForm).toMatch(/export type DebtAccountArchiveFormAccount = Pick<[\s\S]*"id"[\s\S]*"name"[\s\S]*>;/);
    expect(archiveForm).toMatch(/name="debtAccountId"/);
    expect(archiveForm).toMatch(/value=\{account\.id\}/);
    expect(archiveForm).toMatch(/Archive debt account/);
    expect(archiveForm).not.toMatch(/name="userId"|value=\{account\.userId\}/);
    expect(actions).toMatch(/archiveDebtAccountAction/);
    expect(actions).toMatch(/requireCurrentOwnershipContext\(\)/);
    expect(actions).toMatch(/formData\.get\("debtAccountId"\)/);
    expect(actions).not.toMatch(/formData\.get\(["']userId["']\)/);
    expect(workflow).toMatch(/archiveDebtAccountForOwner\(owner\.userId, debtAccountIdResult\.value\)/);
    expect(prismaRepository).toMatch(/status:\s*"CLOSED"/);
    expect(prismaRepository).toMatch(/closedOn:\s*new Date\(\)/);
    expect(prismaRepository).not.toMatch(/\.delete\(/);
  });

  it("keeps unauthenticated users in a safe sign-in-required state", () => {
    const page = source(debtsPagePath);
    const state = source(debtsStatePath);

    expect(page).toMatch(/state\.status === "authentication-required"/);
    expect(page).toMatch(/Sign in to view debt accounts\./);
    expect(page).toMatch(/Debt accounts only load from an active authenticated owner session\./);
    expect(state).toMatch(/catch \(error\)/);
    expect(state).toMatch(/AuthenticationRequiredError/);
    expect(state).toMatch(/UserNotActiveError/);
  });

  it("renders the Phase 15 read-only diagnostic summary from state without client-owned identifiers", () => {
    const page = source(debtsPagePath);
    const state = source(debtsStatePath);

    expect(page).toMatch(/<DebtDiagnosticSummarySection diagnostic=\{state\.diagnostic\} \/>/);
    expect(page).toMatch(/function DebtDiagnosticSummarySection\(\{ diagnostic \}: \{ readonly diagnostic: DebtDiagnosticSummaryState \}\)/);
    expect(page).toMatch(/debt-diagnostic-summary-heading/);
    expect(page).toMatch(/Monthly required debt payment total/);
    expect(page).toMatch(/Debt-to-income rate/);
    expect(page).toMatch(/Active debt account contributors/);
    expect(page).toMatch(/formatExactPercent\(diagnostic\.debtToIncomeRate\)/);
    expect(page).toMatch(/formatCurrencyMinorUnits\(diagnostic\.monthlyRequiredDebtPaymentTotalMinor, diagnostic\.period\.currencyCode\)/);
    expect(page).toMatch(/diagnostic\.contributors\.map\(\(contributor\)/);
    expect(page).not.toMatch(/name="userId"|value=\{.*userId|getServerSession|@\/lib\/prisma/);
    expect(state).toMatch(/requireCurrentOwnershipContext/);
    expect(state).toMatch(/buildMonthlyBudgetSummary/);
    expect(state).toMatch(/diagnoseDebt/);
    expect(state).toMatch(/listPlannedBudgetLinesForOwnerPeriod\(ownerUserId, selectedPeriod\.id\)/);
    expect(state).toMatch(/listTransactionsForOwnerPeriod\(ownerUserId, selectedPeriod\.id\)/);
  });

  it("renders educational unavailable states for missing diagnostic inputs", () => {
    const page = source(debtsPagePath);

    expect(page).toMatch(/NO_MONTHLY_PERIOD/);
    expect(page).toMatch(/Create a monthly budget period before reading this diagnostic\./);
    expect(page).toMatch(/NO_ACTIVE_DEBT_ACCOUNTS/);
    expect(page).toMatch(/Add an active debt account before reading this diagnostic\./);
    expect(page).toMatch(/ACTUAL_INCOME_MISSING/);
    expect(page).toMatch(/actual income transaction/);
    expect(page).toMatch(/ZERO_ACTUAL_INCOME/);
    expect(page).toMatch(/Actual income is zero for this period/);
    expect(page).toMatch(/educational signal, not financial advice/);
  });

  it("labels actual versus planned-estimate debt diagnostics in state and UI copy", () => {
    const page = source(debtsPagePath);
    const state = source(debtsStatePath);

    expect(state).toMatch(/incomeBasis:\s*"actual" \| "planned-estimate"/);
    expect(page).toMatch(/Income basis/);
    expect(page).toMatch(/Actual income/);
    expect(page).toMatch(/Planned income estimate/);
    expect(page).toMatch(/uses planned income because actual income is unavailable or incomplete/i);
    expect(page).toMatch(/estimate, not actual financial advice/i);
  });

  it("keeps Phase 15 read-only and out of chart, import, AI, provider, bank sync, route, and schema scope", () => {
    const page = source(debtsPagePath);
    const state = source(debtsStatePath);

    expect(existsSync(debtsRoutePath)).toBe(false);
    expect(`${page}\n${state}`).not.toMatch(/recharts|<canvas|<svg|CSV|XLSX|workbook|import job|\bAI\b|\badvisor\b|\bprovider\b|bank sync|external integration/i);
    expect(`${page}\n${state}`).not.toMatch(/createDebtPaymentAction|updateDebtPaymentAction|deleteDebtPaymentAction|schema\.prisma/);
  });

  it("defines owner-scoped read-only debt account repositories", () => {
    const repository = source(debtRepositoryPath);
    const prismaRepository = source(prismaDebtRepositoryPath);

    expect(repository).toMatch(/export type OwnedDebtAccount/);
    expect(repository).toMatch(/listActiveDebtAccountsForOwner/);
    expect(repository).toMatch(/account\.userId === ownerUserId && account\.status === "ACTIVE"/);
    expect(prismaRepository).toMatch(/where:\s*\{ userId: ownerUserId, status: "ACTIVE" \}/);
    expect(prismaRepository).toMatch(/currentBalanceMinor:\s*record\.currentBalanceMinor\.toString\(\)/);
    expect(prismaRepository).toMatch(/defaultRequiredPaymentMinor:\s*record\.defaultRequiredPaymentMinor\.toString\(\)/);
  });

  it("adds mobile-first debt page CSS that cannot require horizontal scrolling", () => {
    const debtPage = declarationBlock(".debt-page");
    const debtContainers = declarationBlock(".debt-hero,\n.debt-panel,\n.debt-empty-state");
    const debtBandGrid = declarationBlock(".debt-band-grid");
    const debtBandCard = declarationBlock(".debt-band-card");
    const debtBandCardText = declarationBlock(".debt-band-card p,\n.debt-band-card strong,\n.debt-band-card small");
    const debtAccountGrid = declarationBlock(".debt-account-grid");
    const debtAccountCard = declarationBlock(".debt-account-card");

    expect(debtPage).toMatch(/display:\s*grid\s*;/);
    expect(debtPage).toMatch(/min-width:\s*0\s*;/);
    expect(debtPage).toMatch(/max-width:\s*100%\s*;/);
    expect(debtContainers).toMatch(/min-width:\s*0\s*;/);
    expect(debtContainers).toMatch(/max-width:\s*100%\s*;/);
    expect(debtBandGrid).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)\s*;/);
    expect(debtAccountGrid).toMatch(/grid-template-columns:\s*minmax\(0,\s*1fr\)\s*;/);
    expect(debtBandCard).toMatch(/min-width:\s*0\s*;/);
    expect(debtAccountCard).toMatch(/min-width:\s*0\s*;/);
    expect(debtBandCardText).toMatch(/overflow-wrap:\s*anywhere\s*;/);
  });

  it("keeps debt account management scoped to create, edit, and archive without hard delete, payment, charts, imports, or AI scope", () => {
    const page = source(debtsPagePath);
    const state = source(debtsStatePath);
    const actions = source(debtsActionsPath);

    expect(existsSync(debtsRoutePath)).toBe(false);
    expect(page).not.toMatch(/@\/lib\/prisma|@prisma\/client|getServerSession|["']use server["']|formData|get\(["'](?:userId|debtAccountId)["']\)/);
    expect(`${page}\n${state}\n${actions}`).not.toMatch(/\b(?:delete|recordPayment|recharts|Chart|CSV|XLSX|PDF|workbook|import job|AI|advisor|provider|bank sync|external integration)\b/i);
  });
});
