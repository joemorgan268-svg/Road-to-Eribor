# Road to Erebor: Strava running tracker

## What this is
A small personal web app. A runner connects their Strava account, and the app adds up their runs since a chosen start date and shows how far along Bilbo's journey (The Hobbit: Bag End to the Lonely Mountain) they have travelled.

It is a hobby project for me (Joseph) and up to about 10 friends. Each person signs in with their own Strava account and sees **only their own** progress. There are no leaderboards and no comparing runners.

## Owner context
- I'm not a professional developer. Explain setup steps plainly, tell me exactly what to click or paste, and keep the codebase small and readable.
- I work best iteratively: build a working thin slice first, show it to me, then add features.
- Ask before adding new paid services or big dependencies.

## Tech stack (default; propose changes if there's a clearly simpler option)
- **Next.js (App Router) + TypeScript**, deployed on **Vercel** (free tier)
- **Supabase** (free tier Postgres) for users, Strava tokens and cached activities
- Styling: plain CSS modules or Tailwind. Keep it light.
- Journey map: hand-drawn **SVG** in the repo (original artwork, see Design)

## Strava integration
- Strava API app created by me at https://www.strava.com/settings/api
- OAuth 2.0: `https://www.strava.com/oauth/authorize` with scope `read,activity:read` (offer `activity:read_all` only if I ask, for private runs)
- Token exchange and refresh: `POST https://www.strava.com/oauth/token`. Access tokens expire after a few hours, so always refresh server-side before calling the API
- Activities: `GET https://www.strava.com/api/v3/athlete/activities?after=<epoch>&per_page=200&page=<n>`
- Count activities where `sport_type` is `Run`, `TrailRun` or `VirtualRun` (setting to include/exclude treadmill/virtual). `distance` is in **metres**
- Cache activities in the DB and only fetch new ones (`after` = latest cached start time). Default rate limits are 200 requests / 15 min and 2,000 / day, which is plenty, but don't refetch everything on every page load
- New Strava apps start in Single Player Mode (1 athlete). I'll self-upgrade to 10 athletes in the Strava API dashboard when friends join
- Later (v2): webhooks for new activities and the deauthorisation event

### Strava rules this app must follow (non-negotiable)
- Show a user's Strava data **only to that user**. No public pages, feeds or leaderboards built from Strava data
- **Never send Strava data to any AI/LLM service** and never use it for AI features
- Use the official "Connect with Strava" button and "Powered by Strava" attribution per Strava's brand guidelines. Don't imitate Strava's look
- When a user disconnects (or deauthorises on Strava), delete their tokens and cached activities
- Keep tokens server-side only. Secrets live in env vars (`.env.local`, Vercel env). Never commit them

## Journey data
Put this in one editable file, `data/journeys/bilbo.json`. Distances are **approximate** (fan reckoning, roughly 950 miles / 1,530 km total). Label them as approximate in the UI.

| Stage | Cumulative km |
|---|---|
| Bag End, Hobbiton | 0 |
| The Green Dragon, Bywater | 3 |
| Brandywine Bridge (leaving the Shire) | 70 |
| The Lone-lands | 400 |
| The Trollshaws | 560 |
| Ford of Bruinen | 700 |
| Rivendell | 735 |
| High Pass and Goblin-town | 830 |
| The Eagles' Eyrie | 870 |
| The Carrock | 900 |
| Beorn's Hall | 930 |
| Mirkwood: the Elf-path | 1000 |
| The Enchanted River | 1100 |
| The Elvenking's Halls | 1260 |
| Lake-town (Esgaroth) | 1420 |
| The Lonely Mountain (Erebor) | 1530 |

Each stage gets a short **original** one-line description (written by us, not quoted from the books) and an (x, y) position on the SVG map.

The structure must allow more journeys later (e.g. Frodo: Bag End to Mount Doom) without code changes, just a new JSON file.

## MVP features (v1)
1. Landing page: what it is, plus "Connect with Strava"
2. After connecting: pick a journey start date (default: today) and units (km/miles)
3. Journey page:
   - Illustrated trail map with the runner's marker at their current position (interpolated between stages)
   - Total distance run since start, % of journey, current stage, next stage plus distance to go
   - Milestones reached (unlocked) vs. still ahead
   - Arrival estimate for Erebor at the runner's average weekly distance over the last 4 weeks
   - Recent runs list (date, name, distance) showing which counted
   - "Sync now" button plus automatic sync on visit if the last sync was over 1 hour ago
4. Settings: change start date, units, include virtual runs, disconnect (deletes data)
5. Works well on a phone

## v2 ideas (don't build until asked)
- Frodo's journey as "Book 2" once Erebor is reached
- Downloadable progress card image the user can choose to share themselves (generated from their own data, on their device)
- Badges (streaks, longest run, first 100 km)
- Strava webhooks
- Small celebration when a milestone unlocks

## Design
- Original illustrated trail map: rolling Shire hills, the Misty Mountains, dark Mirkwood, the Long Lake, the Lonely Mountain. **Do not copy or trace Tolkien's published maps or artwork**, and don't use Tolkien Estate logos or official fonts. Place names are fine
- No quotations from the books. All flavour text is our own
- Warm, adventurous feel; readable text; works in light and dark mode
- Personal, non-commercial project: no ads, no payments

## Build plan
1. **Phase 1, skeleton:** Next.js app, Strava OAuth login, store tokens in Supabase, fetch and display my total run distance since a start date (no map yet). Deploy to Vercel
2. **Phase 2, journey:** journey JSON, progress calculation, stage list, stats, arrival estimate
3. **Phase 3, map:** SVG trail map with marker and milestone states
4. **Phase 4, polish:** settings, disconnect/delete, mobile layout, Strava attribution, error states (expired token, rate limit, no runs yet)
5. **Phase 5:** invite friends (raise athlete capacity to 10), then v2 ideas

Write a small test for the progress calculation (distance → current stage, % and position between stages).
