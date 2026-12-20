// Choose the journey start date and units.
import { redirect } from "next/navigation";
import { getSession } from "@/lib/session";
import { db } from "@/lib/db";

async function save(formData: FormData) {
  "use server";
  const session = await getSession();
  if (!session) redirect("/");

  const startDate = String(formData.get("start_date") ?? "");
  const units = formData.get("units") === "mi" ? "mi" : "km";
  if (!/^\d{4}-\d{2}-\d{2}$/.test(startDate)) redirect("/setup?error=date");

  const { data: before } = await db().from("athletes").select("start_date").eq("id", session.athleteId).single();
  if (before && before.start_date !== startDate) {
    // New start date: forget cached runs so the next sync fetches from the new date.
    await db().from("activities").delete().eq("athlete_id", session.athleteId);
  }

  const { error } = await db()
    .from("athletes")
    .update({ start_date: startDate, units, ...(before?.start_date !== startDate && { last_synced_at: null }) })
    .eq("id", session.athleteId);
  if (error) {
    console.error("Saving settings failed:", error.message);
    redirect("/setup?error=db");
  }
  redirect("/");
}

export default async function Setup({ searchParams }: { searchParams: Promise<{ error?: string }> }) {
  const session = await getSession();
  if (!session) redirect("/");
  const { error } = await searchParams;

  const { data: athlete } = await db()
    .from("athletes")
    .select("start_date, units")
    .eq("id", session.athleteId)
    .maybeSingle();
  if (!athlete) redirect("/");

  const today = new Date().toISOString().slice(0, 10);

  return (
    <main>
      <h1>Set out on the road</h1>
      <p>Pick the day your journey begins. Runs from that day onwards will count.</p>
      {error && <p className="error">That didn&apos;t save. Please check the date and try again.</p>}

      <form action={save} className="stack">
        <label>
          Start date
          <input type="date" name="start_date" defaultValue={athlete.start_date ?? today} max={today} required />
        </label>

        <fieldset>
          <legend>Units</legend>
          <label>
            <input type="radio" name="units" value="km" defaultChecked={athlete.units !== "mi"} /> Kilometres
          </label>
          <label>
            <input type="radio" name="units" value="mi" defaultChecked={athlete.units === "mi"} /> Miles
          </label>
        </fieldset>

        <button type="submit">Save</button>
      </form>
    </main>
  );
}
