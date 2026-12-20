-- Road to Erebor database. Paste all of this into Supabase > SQL Editor and click Run.
-- Safe to run more than once.

-- One row per runner who has connected Strava.
create table if not exists athletes (
  id               bigint primary key,          -- Strava athlete id
  name             text not null,
  access_token     text not null,
  refresh_token    text not null,
  expires_at       timestamptz not null,        -- when access_token stops working
  start_date       date,                        -- journey start (chosen in step 4)
  units            text not null default 'km',  -- 'km' or 'mi'
  include_virtual  boolean not null default true,
  last_synced_at   timestamptz,
  created_at       timestamptz not null default now()
);

-- Cached runs, so we don't re-download everything from Strava each visit.
create table if not exists activities (
  id           bigint primary key,              -- Strava activity id
  athlete_id   bigint not null references athletes(id) on delete cascade,
  name         text not null,
  sport_type   text not null,
  distance_m   double precision not null,       -- metres
  start_date   timestamptz not null
);
create index if not exists activities_athlete_start on activities (athlete_id, start_date);

-- Lock both tables: only our server (using the secret key) can read or write them.
alter table athletes enable row level security;
alter table activities enable row level security;

-- Let the app's server (the secret / service_role key) use these tables.
-- Newer Supabase projects don't grant this automatically.
grant select, insert, update, delete on athletes, activities to service_role;
