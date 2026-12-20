// A tiny signed cookie that remembers who is logged in.
// It holds only the Strava athlete id and first name, never tokens.
import { createHmac, timingSafeEqual } from "crypto";
import { cookies } from "next/headers";

const COOKIE = "session";

export type Session = { athleteId: number; name: string };

function sign(value: string): string {
  const secret = process.env.SESSION_SECRET;
  if (!secret) throw new Error("SESSION_SECRET is not set in .env.local");
  return createHmac("sha256", secret).update(value).digest("base64url");
}

export function encodeSession(session: Session): string {
  const value = Buffer.from(JSON.stringify(session)).toString("base64url");
  return `${value}.${sign(value)}`;
}

export async function getSession(): Promise<Session | null> {
  const raw = (await cookies()).get(COOKIE)?.value;
  if (!raw) return null;
  const [value, signature] = raw.split(".");
  if (!value || !signature) return null;
  const expected = Buffer.from(sign(value));
  const given = Buffer.from(signature);
  if (expected.length !== given.length || !timingSafeEqual(expected, given)) return null;
  return JSON.parse(Buffer.from(value, "base64url").toString());
}

export const SESSION_COOKIE = COOKIE;
