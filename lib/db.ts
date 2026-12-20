// Server-side Supabase client. Uses the SECRET key, so only import this
// from server code (route handlers and server components), never from the browser.
import { createClient } from "@supabase/supabase-js";

export function db() {
  const url = process.env.SUPABASE_URL;
  const key = process.env.SUPABASE_SECRET_KEY;
  if (!url || !key) throw new Error("SUPABASE_URL or SUPABASE_SECRET_KEY is not set in .env.local");
  // Keep only "https://xxxx.supabase.co", in case extra like "/rest/v1/" was pasted.
  return createClient(new URL(url.trim()).origin, key.trim(), { auth: { persistSession: false } });
}
