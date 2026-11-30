import { readFileSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";

const packageJson = JSON.parse(
  readFileSync(resolve("package.json"), "utf8"),
) as { scripts?: Record<string, string> };

describe("Vercel Prisma build contract", () => {
  it("generates the Prisma client before building Next.js", () => {
    const buildScript = packageJson.scripts?.build;

    expect(buildScript).toBeDefined();
    expect(buildScript).toMatch(/\bprisma generate\b/);
    expect(buildScript).toMatch(/\bnext build\b/);
    expect(buildScript!.indexOf("prisma generate")).toBeLessThan(
      buildScript!.indexOf("next build"),
    );
  });
});
