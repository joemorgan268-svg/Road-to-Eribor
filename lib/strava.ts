// Talking to Strava: keeping the access token fresh and syncing runs into our database.
import { db } from "@/lib/db";

export const RUN_TYPES = ["Run", "TrailRun", "VirtualRun"];

type Athlete = {
  id: number;
  access_token: string;
  refresh_token: string;
  expires_at: string;
  start_date: string;
};

// Strava access tokens last ~6 hours. If ours expires within 5 minutes, swap the
// refresh token for a new one (server-side) and save it.
async function getAccessToken(athlete: Athlete): Promise<string> {
  if (new Date(athlete.expires_at).getTime() - Date.now() > 5 * 60 * 1000) {
    return athlete.access_token;
  }
  const res = await fetch("https://www.strava.com/oauth/token", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      client_id: process.env.STRAVA_CLIENT_ID,
      client_secret: process.env.STRAVA_CLIENT_SECRET,
      grant_type: "refresh_token",
      refresh_token: athlete.refresh_token,
    }),
  });
  if (!res.ok) throw new Error(`Strava token refresh failed (${res.status})`);
  const data = await res.json();
  await db()
    .from("athletes")
    .update({
      access_token: data.access_token,
      refresh_token: data.refresh_token,
      expires_at: new Date(data.expires_at * 1000).toISOString(),
    })
    .eq("id", athlete.id);
  return data.access_token;
}

// Fetch runs we haven't cached yet and save them.
// Starts after the newest cached run, or at the journey start date if nothing is cached.
export async function syncRuns(athleteId: number): Promise<number> {
  const { data: athlete, error } = await db()
    .from("athletes")
    .select("id, access_token, refresh_token, expires_at, start_date")
    .eq("id", athleteId)
    .single();
  if (error || !athlete) throw new Error("Athlete not found");

  const { data: latest } = await db()
    .from("activities")
    .select("start_date")
    .eq("athlete_id", athleteId)
    .order("start_date", { ascending: false })
    .limit(1)
    .maybeSingle();

  const fromDate = latest ? new Date(latest.start_date) : new Date(`${athlete.start_date}T00:00:00Z`);
  const after = Math.floor(fromDate.getTime() / 1000);
  const token = await getAccessToken(athlete);

  let saved = 0;
  for (let page = 1; page <= 20; page++) {
    const url = `https://www.strava.com/api/v3/athlete/activities?after=${after}&per_page=200&page=${page}`;
    const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
    if (res.status === 429) throw new Error("Strava rate limit reached, try again in 15 minutes");
    if (!res.ok) throw new Error(`Strava activities request failed (${res.status})`);
    const items: any[] = await res.json();

    const runs = items
      .filter((a) => RUN_TYPES.includes(a.sport_type))
      .map((a) => ({
        id: a.id,
        athlete_id: athleteId,
        name: a.name,
        sport_type: a.sport_type,
        distance_m: a.distance,
        start_date: a.start_date,
      }));
    if (runs.length) {
      const { error: saveError } = await db().from("activities").upsert(runs);
      if (saveError) throw new Error(`Saving runs failed: ${saveError.message}`);
      saved += runs.length;
    }
    if (items.length < 200) break; // last page
  }

  await db().from("athletes").update({ last_synced_at: new Date().toISOString() }).eq("id", athleteId);
  return saved;
}
