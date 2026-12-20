import { getSession } from "@/lib/session";
import { db } from "@/lib/db";

const ERRORS: Record<string, string> = {
  denied: "Strava connection was cancelled.",
  state: "Something went wrong with the sign-in. Please try again.",
  scope: "Please tick the box to let us read your activities, then try again.",
  token: "Strava didn't accept the sign-in. Please try again.",
  db: "Couldn't save your connection. Check the terminal for details.",
};

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await getSession();
  const { error } = await searchParams;

  // Check the runner really is saved in the database.
  const athlete = session
    ? (await db().from("athletes").select("name").eq("id", session.athleteId).maybeSingle()).data
    : null;

  return (
    <main>
      <h1>Road to Erebor</h1>
      <p>Your runs, added up along Bilbo&apos;s road from Bag End to the Lonely Mountain.</p>

      {error && <p className="error">{ERRORS[error] ?? "Something went wrong."}</p>}

      {session && athlete ? (
        <>
          <p>Hello, {session.name}! You&apos;re connected to Strava, and your connection is saved.</p>
          <form action="/api/logout" method="post">
            <button type="submit">Log out</button>
          </form>
        </>
      ) : (
        // Placeholder: swapped for Strava's official button image in Phase 4.
        <a className="button" href="/api/strava/login">Connect with Strava</a>
      )}
    </main>
  );
}
