// Strava sends the user back here after they click "Authorize".
import { NextRequest, NextResponse } from "next/server";
import { encodeSession, SESSION_COOKIE } from "@/lib/session";
import { db } from "@/lib/db";

export async function GET(req: NextRequest) {
  const appUrl = process.env.APP_URL!;
  const params = req.nextUrl.searchParams;
  const code = params.get("code");
  const state = params.get("state");
  const scope = params.get("scope") ?? "";

  if (params.get("error") || !code) return NextResponse.redirect(`${appUrl}/?error=denied`);
  if (!state || state !== req.cookies.get("oauth_state")?.value) {
    return NextResponse.redirect(`${appUrl}/?error=state`);
  }
  if (!scope.includes("activity:read")) return NextResponse.redirect(`${appUrl}/?error=scope`);

  // Swap the one-time code for tokens (server-side only).
  const tokenRes = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.STRAVA_CLIENT_ID,
      client_secret: process.env.STRAVA_CLIENT_SECRET,
      code,
      grant_type: "authorization_code",
    }),
  });
  if (!tokenRes.ok) return NextResponse.redirect(`${appUrl}/?error=token`);
  const data = await tokenRes.json();

  // Save (or update) this runner and their tokens. Tokens never leave the server.
  const { error } = await db()
    .from("athletes")
    .upsert({
      id: data.athlete.id,
      name: data.athlete.firstname,
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: new Date(data.expires_at * 1000).toISOString(),
    });
  if (error) {
    console.error("Saving athlete failed:", error.message);
    return NextResponse.redirect(`${appUrl}/?error=db`);
  }

  const res = NextResponse.redirect(appUrl);
  res.cookies.set(SESSION_COOKIE, encodeSession({ athleteId: data.athlete.id, name: data.athlete.firstname }), {
    httpOnly: true,
    secure: process.env.NODE_ENV === "production",
    sameSite: "lax",
    maxAge: 60 * 60 * 24 * 30,
    path: "/",
  });
  res.cookies.delete("oauth_state");
  return res;
}
