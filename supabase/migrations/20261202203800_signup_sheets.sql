-- Parent sign-ups (user, 2026-12-02): "a coach can choose a time-block on their calendar that appears on parents'
-- dashboards", split into the time increments the coach picks, with the coach's own title. Parents take one block
-- first come, first served; a taken block is gone for everyone else. The coach copies the link to it, or emails it
-- to the parents through the site.
--
--   * signup_sheets: one block of time on one team's calendar (a date, a start and an end) split into slots of
--     slot_minutes. Coaches, assistants and admins add, rename and remove them; every staff member reads them; an
--     approved parent reads the ones on her daughters' current teams. The date and times never change once saved (a
--     trigger), so nobody's booked time moves under them: remove it and add a new one instead.
--   * signup_slots: the slots, made by a trigger when the sheet is saved. A taken slot names the player whose family
--     took it (player_id), which parent (booked_by) and when. One slot per player on a sheet, so two parents of the
--     same daughter can't take two. Parents take and give back slots only through book_signup_slot and
--     release_signup_slot; a coach can free any slot.
--   * email_signup_sheet: a coach emails the link to the parents of the team's current players (job
--     email.signup_sheet, docs/architecture/jobs.md). The worker reads the addresses with jobs_signup_sheet_email,
--     so no coach sees them.

create table public.signup_sheets (
  id           uuid primary key default gen_random_uuid(),
  team_id      uuid not null references public.teams (id) on delete cascade,
  title        text not null check (char_length(btrim(title)) between 1 and 80),
  on_date      date not null,
  starts       time not null,
  ends         time not null,
  slot_minutes smallint not null check (slot_minutes in (5, 10, 15, 20, 30, 45, 60)),
  location     text check (char_length(location) <= 120),
  notes        text check (char_length(notes) <= 1000),
  emailed_at   timestamptz,
  created_by   uuid default auth.uid() references auth.users (id) on delete set null,
  created_at   timestamptz not null default now(),
  updated_by   uuid default auth.uid() references auth.users (id) on delete set null,
  updated_at   timestamptz not null default now(),
  constraint signup_sheets_times check (ends > starts),
  -- at least one slot, and at most 96 (src/lib/signups.ts, MAX_SLOTS)
  constraint signup_sheets_slot_count check (
    extract(epoch from ends - starts) / 60 >= slot_minutes
    and extract(epoch from ends - starts) / 60 / slot_minutes <= 96)
);
create index signup_sheets_team_date_idx on public.signup_sheets (team_id, on_date);
comment on table public.signup_sheets is
  'A block of time on a team''s calendar that parents sign up for, split into slots of slot_minutes (src/lib/signups.ts).';

create table public.signup_slots (
  id        uuid primary key default gen_random_uuid(),
  sheet_id  uuid not null references public.signup_sheets (id) on delete cascade,
  starts    time not null,
  ends      time not null,
  player_id uuid references public.players (id) on delete set null,
  booked_by uuid references auth.users (id) on delete set null,
  booked_at timestamptz,
  constraint signup_slots_time unique (sheet_id, starts)
);
create index signup_slots_player_idx on public.signup_slots (player_id);
-- one slot per player on a sheet
create unique index signup_slots_one_each on public.signup_slots (sheet_id, player_id) where player_id is not null;
comment on table public.signup_slots is
  'The slots of a sign-up. Taken when player_id is set: her family took it (booked_by, booked_at). One per player per sheet.';

-- The slots, made with the sheet: start, start + slot_minutes, ... up to the end.
create function private.make_signup_slots() returns trigger
language plpgsql set search_path = '' as $$
begin
  insert into public.signup_slots (sheet_id, starts, ends)
  select new.id, g::time, (g + make_interval(mins => new.slot_minutes))::time
    from generate_series(date '2000-01-01' + new.starts,
                         date '2000-01-01' + new.ends - make_interval(mins => new.slot_minutes),
                         make_interval(mins => new.slot_minutes)) g;
  return null;
end $$;
revoke all on function private.make_signup_slots() from public;
create trigger make_signup_slots after insert on public.signup_sheets
  for each row execute function private.make_signup_slots();

-- The team, date and times stay as saved: parents booked those times.
create function private.signup_sheet_fixed() returns trigger
language plpgsql set search_path = '' as $$
begin
  if (new.team_id, new.on_date, new.starts, new.ends, new.slot_minutes)
     is distinct from (old.team_id, old.on_date, old.starts, old.ends, old.slot_minutes) then
    raise exception 'a sign-up''s date and times can''t change once it''s saved' using errcode = '22023';
  end if;
  return new;
end $$;
revoke all on function private.signup_sheet_fixed() from public;
create trigger signup_sheet_fixed before update on public.signup_sheets
  for each row execute function private.signup_sheet_fixed();

create trigger set_updated_at before update on public.signup_sheets
  for each row execute function private.set_updated_at();
create trigger set_updated_by before update on public.signup_sheets
  for each row execute function private.set_updated_by();

-- staff read; coaches, assistants and admins write
select private.apply_staff_rls('public.signup_sheets');
select private.apply_staff_rls('public.signup_slots');

-- an approved parent reads the sign-ups on her daughters' current teams, and their slots
create policy "parents read their teams' sign-ups" on public.signup_sheets for select to authenticated
  using (team_id in (select private.my_child_team_ids()));
create policy "parents read their teams' sign-up slots" on public.signup_slots for select to authenticated
  using (sheet_id in (select s.id from public.signup_sheets s where s.team_id in (select private.my_child_team_ids())));

-- Is this the caller's daughter, on this team's current roster, with an approved link to it?
create function private.parent_on_team(p_player_id uuid, p_team_id uuid) returns boolean
language sql stable security definer set search_path = '' as $$
  select exists (select 1
                   from public.parent_links l
                   join public.roster_entries r on r.player_id = l.player_id and r.team_id = l.team_id
                  where l.parent_id = (select auth.uid()) and l.player_id = p_player_id and l.team_id = p_team_id
                    and l.status = 'approved' and r.active and r.season_id = private.team_current_season(p_team_id))
$$;
revoke all on function private.parent_on_team(uuid, uuid) from public;

-- A parent takes a slot for her daughter, first come, first served. Her earlier slot on the same sign-up, if any,
-- goes back in the same step (changing her time). Someone else's slot raises P0014; a day already past P0013.
create function private.book_signup_slot(p_slot_id uuid, p_player_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_sheet public.signup_sheets;
begin
  select s.* into v_sheet
    from public.signup_slots x join public.signup_sheets s on s.id = x.sheet_id
   where x.id = p_slot_id;
  if not found then
    raise exception 'that sign-up is gone' using errcode = 'P0002';
  end if;
  if not private.parent_on_team(p_player_id, v_sheet.team_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_sheet.on_date < private.team_today() then
    raise exception 'that day has passed' using errcode = 'P0013';
  end if;
  update public.signup_slots set player_id = null, booked_by = null, booked_at = null
   where sheet_id = v_sheet.id and player_id = p_player_id and id <> p_slot_id;
  -- only while it's free: two parents at once, the second finds it taken (the row lock makes it wait, then re-check)
  update public.signup_slots set player_id = p_player_id, booked_by = (select auth.uid()), booked_at = now()
   where id = p_slot_id and player_id is null;
  if not found and not exists (select 1 from public.signup_slots where id = p_slot_id and player_id = p_player_id) then
    raise exception 'someone just took that time' using errcode = 'P0014';
  end if;
end $$;
select private.expose('private.book_signup_slot(uuid, uuid)');

-- Gives a slot back: her approved parent (until the day has passed), or a coach (any time).
create function private.release_signup_slot(p_slot_id uuid) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_player uuid;
  v_date   date;
begin
  select x.player_id, s.on_date into v_player, v_date
    from public.signup_slots x join public.signup_sheets s on s.id = x.sheet_id
   where x.id = p_slot_id;
  if not found then
    raise exception 'that sign-up is gone' using errcode = 'P0002';
  end if;
  if v_player is null then
    return;
  end if;
  if not (select private.can_edit()) then
    if not (select private.is_parent_of(v_player)) then
      raise exception 'not allowed' using errcode = '42501';
    end if;
    if v_date < private.team_today() then
      raise exception 'that day has passed' using errcode = 'P0013';
    end if;
  end if;
  update public.signup_slots set player_id = null, booked_by = null, booked_at = null where id = p_slot_id;
end $$;
select private.expose('private.release_signup_slot(uuid)');

-- A coach emails the sign-up's link to the parents of the team's current players: one job, and a second click within
-- 10 minutes is the same job (no double emails). Returns how many parents it goes to; nobody sees the addresses.
create function private.email_signup_sheet(p_sheet_id uuid) returns integer
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_team  uuid;
  v_count integer;
begin
  if not (select private.can_edit()) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  select team_id into v_team from public.signup_sheets where id = p_sheet_id;
  if not found then
    raise exception 'that sign-up is gone' using errcode = 'P0002';
  end if;
  select count(distinct l.parent_id)::integer into v_count
    from public.parent_links l
    join auth.users u on u.id = l.parent_id
    join public.roster_entries r on r.player_id = l.player_id and r.team_id = l.team_id
   where l.team_id = v_team and l.status = 'approved' and u.email is not null
     and r.active and r.season_id = private.team_current_season(v_team);
  if v_count > 0 then
    perform private.enqueue_job(
      'email.signup_sheet',
      'signup_sheet:' || p_sheet_id::text || ':' || floor(extract(epoch from now()) / 600)::bigint::text,
      jsonb_build_object('sheet_id', p_sheet_id,
                         'sender', left(coalesce((select display_name from public.staff where user_id = (select auth.uid())), 'Your coach'), 80)));
    update public.signup_sheets set emailed_at = now() where id = p_sheet_id;
  end if;
  return v_count;
end $$;
select private.expose('private.email_signup_sheet(uuid)');

-- What the sign-up email needs, for the job worker only (the jobs secret): the addresses, one row.
create function private.jobs_signup_sheet_email(p_secret text, p_sheet_id uuid)
returns table (recipients text[], team_name text, title text, on_date date, starts time, ends time, slot_minutes smallint,
               location text, notes text, open_slots integer)
language plpgsql stable security definer set search_path = '' as $$
#variable_conflict use_column
begin
  perform private.jobs_check(p_secret);
  return query
    select coalesce((select array_agg(distinct u.email::text order by u.email::text)
                       from public.parent_links l
                       join auth.users u on u.id = l.parent_id
                       join public.roster_entries r on r.player_id = l.player_id and r.team_id = l.team_id
                      where l.team_id = s.team_id and l.status = 'approved' and u.email is not null
                        and r.active and r.season_id = private.team_current_season(s.team_id)), '{}'),
           t.name, s.title, s.on_date, s.starts, s.ends, s.slot_minutes, s.location, s.notes,
           (select count(*)::integer from public.signup_slots x where x.sheet_id = s.id and x.player_id is null)
      from public.signup_sheets s
      join public.teams t on t.id = s.team_id
     where s.id = p_sheet_id;
end $$;
select private.expose('private.jobs_signup_sheet_email(text, uuid)', array['anon']);

-- live: a parent picking a time sees others' picks as they happen (Supabase Realtime, which checks the read rules
-- first; skipped where there's none, as in the test database)
do $$
begin
  if exists (select 1 from pg_publication where pubname = 'supabase_realtime')
     and not exists (select 1 from pg_publication_tables
                      where pubname = 'supabase_realtime' and schemaname = 'public' and tablename = 'signup_slots') then
    alter publication supabase_realtime add table public.signup_slots;
  end if;
end $$;
