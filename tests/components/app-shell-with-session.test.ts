import { existsSync, readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const wrapperPath = resolve("src/components/app-shell-with-session.tsx");
const stylesheetPath = resolve("src/app/globals.css");
const appShellCallers = [
  "src/app/page.tsx",
  "src/app/budget/page.tsx",
  "src/app/dashboard/page.tsx",
  "src/app/debts/page.tsx",
  "src/app/more/page.tsx",
  "src/app/reports/page.tsx",
  "src/app/reports/import/page.tsx",
  "src/components/phase-placeholder.tsx",
] as const;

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

describe("AppShellWithSession", () => {
  it("passes only the safe session name and email to the client shell", () => {
    expect(existsSync(wrapperPath)).toBe(true);

    const wrapper = source(wrapperPath);
    expect(wrapper).toMatch(/getServerSession\(authOptions\)/);
    expect(wrapper).toMatch(/name:\s*session\.user\.name/);
    expect(wrapper).toMatch(/email:\s*session\.user\.email/);
    expect(wrapper).not.toMatch(/id:\s*session\.user\.id/);
    expect(wrapper).toMatch(/<AppShell[\s\S]*viewer=\{viewer\}/);
  });

  it("uses the session-aware wrapper at every AppShell call site", () => {
    for (const callerPath of appShellCallers) {
      const caller = source(resolve(callerPath));
      expect(caller).toMatch(/import \{ AppShellWithSession \} from "@\/components\/app-shell-with-session"/);
      expect(caller).toMatch(/<AppShellWithSession(?:\s|>)/);
      expect(caller).not.toMatch(/<AppShell(?:\s|>)/);
    }
  });

  it("keeps authenticated identity legible in desktop and mobile shell locations", () => {
    const identity = declarationBlock(".user-identity");
    const mobileIdentity = declarationBlock(".mobile-user-identity");
    const desktopIdentity = declarationBlock(".desktop-user-identity");

    expect(identity).toMatch(/min-width:\s*0\s*;/);
    expect(identity).toMatch(/overflow-wrap:\s*anywhere\s*;/);
    expect(mobileIdentity).toMatch(/max-inline-size:\s*12rem\s*;/);
    expect(mobileIdentity).toMatch(/text-align:\s*end\s*;/);
    expect(desktopIdentity).toMatch(/min-height:\s*48px\s*;/);
  });
});
