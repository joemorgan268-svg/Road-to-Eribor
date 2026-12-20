import { getSession } from "@/lib/session";

const ERRORS: Record<string, string> = {
  denied: "Strava connection was cancelled.",
  state: "Something went wrong with the sign-in. Please try again.",
  scope: "Please tick the box to let us read your activities, then try again.",
  token: "Strava didn't accept the sign-in. Please try again.",
};

export default async function Home({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await getSession();
  const { error } = await searchParams;

  return (
    <main>
      <h1>Road to Erebor</h1>
      <p>Your runs, added up along Bilbo&apos;s road from Bag End to the Lonely Mountain.</p>

      {error && <p className="error">{ERRORS[error] ?? "Something went wrong."}</p>}

      {session ? (
        <>
          <p>Hello, {session.name}! You&apos;re connected to Strava.</p>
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
