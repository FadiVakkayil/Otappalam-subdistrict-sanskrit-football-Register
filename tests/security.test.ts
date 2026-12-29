import fs from "node:fs";
import path from "node:path";
import { describe, expect, it } from "vitest";
import {
  constantTimePasswordEquals,
  createRegistrationSessionToken,
  verifyRegistrationSessionToken,
} from "@/lib/security/session";
import { sanitizeCsvCell } from "@/lib/utils";

const TEST_SECRET = "unit-test-hmac-secret-at-least-32-chars-long";

describe("Security Hardening Checks", () => {
  it("signs and verifies registration session tokens and rejects tampering", () => {
    const token = createRegistrationSessionToken(
      { verified: true, termsAccepted: true, category: "UP" },
      TEST_SECRET
    );
    const ok = verifyRegistrationSessionToken(token, TEST_SECRET);
    expect(ok?.verified).toBe(true);
    expect(ok?.termsAccepted).toBe(true);
    expect(ok?.category).toBe("UP");

    // Wrong secret fails
    expect(verifyRegistrationSessionToken(token, "wrong-secret-0123456789abcdef")).toBeNull();

    // Tampered payload fails
    const [, sig] = token.split(".");
    const forgedPayload = Buffer.from(
      JSON.stringify({ verified: true, termsAccepted: true, category: "HS", exp: Date.now() + 60_000 })
    ).toString("base64url");
    expect(verifyRegistrationSessionToken(`${forgedPayload}.${sig}`, TEST_SECRET)).toBeNull();
  });

  it("compares passwords in constant time regardless of length", () => {
    expect(constantTimePasswordEquals("secret-pass", "secret-pass")).toBe(true);
    expect(constantTimePasswordEquals("secret-pass", "secret-pas")).toBe(false);
    expect(constantTimePasswordEquals("short", "much-longer-password")).toBe(false);
  });

  it("neutralizes spreadsheet formula injection in CSV export cells", () => {
    expect(sanitizeCsvCell("=CMD|'/C calc'!A0")).toBe("'=CMD|'/C calc'!A0");
    expect(sanitizeCsvCell("+SUM(A1:A2)")).toBe("'+SUM(A1:A2)");
    expect(sanitizeCsvCell("-10+20")).toBe("'-10+20");
    expect(sanitizeCsvCell("@mention")).toBe("'@mention");
    expect(sanitizeCsvCell('Normal "School", Inc')).toBe('"Normal ""School"", Inc"');
  });

  it("never references SUPABASE_SECRET_KEY or admin client inside any 'use client' module", () => {
    const srcRoot = path.resolve(process.cwd(), "src");
    const files: string[] = [];

    function walk(dir: string) {
      for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
        const full = path.join(dir, entry.name);
        if (entry.isDirectory()) walk(full);
        else if (/\.(ts|tsx)$/.test(entry.name)) files.push(full);
      }
    }

    walk(srcRoot);

    for (const file of files) {
      const content = fs.readFileSync(file, "utf8");
      const isClient =
        content.trimStart().startsWith('"use client"') ||
        content.trimStart().startsWith("'use client'");
      if (isClient) {
        expect(content, `Client file leaks secret key: ${file}`).not.toContain(
          "SUPABASE_SECRET_KEY"
        );
        expect(content, `Client file imports admin client: ${file}`).not.toContain(
          "supabase/admin"
        );
        expect(content, `Client file references registration env password: ${file}`).not.toContain(
          "REGISTRATION_ACCESS_PASSWORD"
        );
      }
    }
  });
});
