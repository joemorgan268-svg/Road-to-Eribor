import { redirect } from "next/navigation";
import { revalidatePath } from "next/cache";
import Link from "next/link";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";
import { syncRuns } from "@/lib/strava";

const ERRORS: Record<string, string> = {
  denied: "Strava connection was cancelled.",
  state: "Something went wrong with the sign-in. Please try again.",
  scope: "Please tick the box to let us read your activities, then try again.",
  token: "Strava didn't accept the sign-in. Please try again.",
  db: "Couldn't save your connection. Check the terminal for details.",
};

const ONE_HOUR = 60 * 60 * 1000;
const KM_PER_MILE = 1.609344;

async function syncNow() {
  "use server";
  const session = await getSession();
  if (!session) redirect("/");
  try {
    await syncRuns(session.athleteId);
  } catch (e) {
    console.error("Sync failed:", (e as Error).message);
    redirect("/?error=sync");
  }
  revalidatePath("/");
}

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await getSession();
  const { error } = await searchParams;

  const athlete = session
    ? (
        await db()
          .from("athletes")
          .select("name, start_date, units, last_synced_at")
          .eq("id", session.athleteId)
          .maybeSingle()
      ).data
    : null;

  if (!session || !athlete) {
    return (
      <main>
        <h1>Road to Erebor</h1>
        <p>Your runs, added up along Bilbo&apos;s road from Bag End to the Lonely Mountain.</p>
        {error && <p className="error">{ERRORS[error] ?? "Something went wrong."}</p>}
        {/* Placeholder: swapped for Strava's official button image in Phase 4. */}
        <a className="button" href="/api/strava/login">Connect with Strava</a>
      </main>
    );
  }

  // Connected but hasn't chosen a start date yet.
  if (!athlete.start_date) redirect("/setup");

  // Automatic sync if we haven't synced in the last hour.
  let syncError = error === "sync";
  const lastSync = athlete.last_synced_at ? new Date(athlete.last_synced_at).getTime() : 0;
  if (Date.now() - lastSync > ONE_HOUR) {
    try {
      await syncRuns(session.athleteId);
      athlete.last_synced_at = new Date().toISOString();
    } catch (e) {
      console.error("Sync failed:", (e as Error).message);
      syncError = true;
    }
  }

  // Add up cached runs since the start date.
  const { data: runs } = await db()
    .from("activities")
    .select("distance_m")
    .eq("athlete_id", session.athleteId)
    .gte("start_date", `${athlete.start_date}T00:00:00Z`);
  const totalKm = (runs ?? []).reduce((sum, r) => sum + r.distance_m, 0) / 1000;
  const miles = athlete.units === "mi";
  const total = miles ? totalKm / KM_PER_MILE : totalKm;

  const fmtDate = (d: string, withTime = false) =>
    new Date(d).toLocaleString("en-GB", {
      day: "numeric",
      month: "long",
      year: "numeric",
      ...(withTime ? { hour: "2-digit", minute: "2-digit", timeZone: "Europe/London" } : { timeZone: "UTC" }),
    });

  return (
    <main>
      <h1>Road to Erebor</h1>
      <p>Hello, {session.name}!</p>

      <p className="total">
        <strong>{total.toFixed(1)}</strong> {miles ? "miles" : "km"}
      </p>
      <p>
        run in {runs?.length ?? 0} {runs?.length === 1 ? "run" : "runs"} since {fmtDate(athlete.start_date)}
        {" · "}
        <Link href="/setup">Edit</Link>
      </p>

      {syncError && <p className="error">Couldn&apos;t fetch your latest runs from Strava. Showing what we have.</p>}

      <form action={syncNow}>
        <button type="submit">Sync now</button>
      </form>
      {athlete.last_synced_at && <p className="muted">Last synced {fmtDate(athlete.last_synced_at, true)}</p>}

      <form action="/api/logout" method="post">
        <button type="submit" className="link">Log out</button>
      </form>
    </main>
  );
}
