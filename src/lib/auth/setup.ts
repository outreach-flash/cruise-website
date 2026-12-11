import { constantTimeEqual } from "better-auth/crypto";
import { MIN_PASSWORD_LENGTH } from "./password";

export type SetupInput = { name: string; email: string; password: string };

const sha256 = (s: string) => crypto.subtle.digest("SHA-256", new TextEncoder().encode(s));

/** Constant time: compares equal-length digests. An unset or empty SETUP_TOKEN never matches. */
export async function setupTokenMatches(given: string, expected: string | undefined): Promise<boolean> {
  if (!expected) return false;
  const [a, b] = await Promise.all([sha256(given), sha256(expected)]);
  return constantTimeEqual(a, b);
}

export function parseSetupForm(form: FormData): { ok: true; data: SetupInput } | { ok: false; error: string } {
  const get = (key: string) => {
    const value = form.get(key);
    return typeof value === "string" ? value : "";
  };
  const data = { name: get("name").trim(), email: get("email").trim().toLowerCase(), password: get("password") };
  if (!data.name || data.name.length > 100) return { ok: false, error: "Enter your name." };
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(data.email) || data.email.length > 254) return { ok: false, error: "Enter a valid email address." };
  if (data.password.length < MIN_PASSWORD_LENGTH || data.password.length > 128)
    return { ok: false, error: `Password must be ${MIN_PASSWORD_LENGTH} to 128 characters.` };
  return { ok: true, data };
}
