-- =============================================================================
-- GGG.Cafe — Five wins after practice (user, 2026-12-15)
--
-- After each practice every player gets an alert to list five things she did well. It's a notification (the bell in
-- the app's menu) that shows for three hours after the practice ends, then goes away; logging her five wins clears
-- it. The more practices she logs, the higher her Five Wins score (the share of her last ten practices she logged,
-- counted only for this; the app works it out from private.five_wins()).
--
-- A practice is a team_events row of kind 'practice'. It ends at its end time, or two hours after its start time
-- when it has no end time (in America/New_York, like the rest of the team calendar); one with neither has no alert.
-- Practices from 2026-12-15 on count. A head coach who turns the Mental GP off for players (Switchboard,
-- player.mental) turns the alert off too.
--
-- practice_wins: her five, one row per practice. Staff read, coaches write (as everywhere); she keeps her own, for
-- her own team's practices; her approved parents read them (view as player). Mentors don't.
-- =============================================================================

create table public.practice_wins (
  id          uuid primary key default gen_random_uuid(),
  player_id   uuid not null references public.players (id) on delete cascade,
  -- a deleted practice keeps what she wrote (and stops counting toward her score)
  event_id    uuid references public.team_events (id) on delete set null,
  practice_on date not null,
  wins        text[] not null check (cardinality(wins) = 5 and char_length(array_to_string(wins, '')) <= 1000),
  created_at  timestamptz not null default now(),
  updated_at  timestamptz not null default now(),
  unique (player_id, event_id)
);
create index practice_wins_event_idx on public.practice_wins (event_id);
create trigger set_updated_at before update on public.practice_wins
  for each row execute function private.set_updated_at();
comment on table public.practice_wins is
  'Five things she did well at a practice (user, 2026-12-15): the after-practice alert, and her Five Wins score.';

select private.apply_staff_rls('public.practice_wins');
create policy "player keeps her own practice wins" on public.practice_wins for all to authenticated
  using (player_id in (select private.my_player_ids()))
  with check (
    player_id in (select private.my_player_ids())
    and event_id in (select e.id from public.team_events e
                      where e.kind = 'practice' and e.team_id in (select private.my_current_team_ids()))
  );
create policy "player keeps her own practice wins (parent view)" on public.practice_wins for select to authenticated
  using (player_id in (select private.my_child_ids()));

-- When a practice ends: its end time, else two hours after it starts (null with neither).
create function private.practice_ends_at(p_date date, p_start time, p_end time) returns timestamptz
language sql stable set search_path = '' as $$
  select case when p_end is null and p_start is null then null
              else (p_date + coalesce(p_end, p_start + interval '2 hours')) at time zone 'America/New_York' end
$$;
revoke all on function private.practice_ends_at(date, time, time) from public;

-- Notifications that go away on their own: the five-wins alert shows for three hours after practice.
alter table public.notifications add column expires_at timestamptz;
alter table public.notifications drop constraint notifications_kind_check;
alter table public.notifications add constraint notifications_kind_check
  check (kind in ('player-of-the-week', 'video-call', 'parent-joined', 'message', 'five-wins'));
-- one alert per player login and practice (the practice is in the link)
create unique index notifications_five_wins_idx on public.notifications (user_id, href) where kind = 'five-wins';

create or replace function private.unread_notifications() returns integer
language sql stable security definer set search_path = '' as $$
  select count(*)::integer from public.notifications
   where user_id = (select auth.uid()) and read_at is null and (expires_at is null or expires_at > now())
$$;

-- Every ten minutes: an alert for each player (her own login) on the roster of a practice that ended in the last
-- three hours, unless she already logged it or the Mental GP is off for her team's players.
create function private.send_five_wins() returns integer
language plpgsql security definer set search_path = '' as $$
declare
  v_added integer;
begin
  insert into public.notifications (user_id, kind, title, body, href, team_id, player_id, expires_at)
  select distinct on (c.user_id, e.id)
         c.user_id, 'five-wins', 'Five wins from practice',
         'List five things you did well at practice. Every practice you log raises your Five Wins score.',
         '/players/' || r.player_id || '/mental/five-wins?practice=' || e.id,
         e.team_id, r.player_id, e.ends_at + interval '3 hours'
    from (select x.id, x.team_id, private.practice_ends_at(x.event_date, x.start_time, x.end_time) as ends_at
            from public.team_events x
           where x.kind = 'practice' and x.event_date between private.team_today() - 1 and private.team_today()) e
    join public.roster_entries r on r.team_id = e.team_id and r.active and r.season_id = private.team_current_season(r.team_id)
    join public.player_claims c on c.roster_entry_id = r.id and c.status = 'approved'
   where e.ends_at <= now() and e.ends_at > now() - interval '3 hours'
     and not exists (select 1 from public.team_features_off f where f.team_id = e.team_id and f.feature = 'player.mental')
     and not exists (select 1 from public.practice_wins w where w.player_id = r.player_id and w.event_id = e.id)
  on conflict (user_id, href) where kind = 'five-wins' do nothing;
  get diagnostics v_added = row_count;
  return v_added;
end $$;
revoke all on function private.send_five_wins() from public;

-- Her practices that count (her current teams', ended, from 2026-12-15 on), the latest ten, with what she logged.
-- For her, her approved parents and staff.
create function private.five_wins(p_player_id uuid)
returns table (event_id uuid, team_id uuid, practice_on date, ends_at timestamptz, wins text[], logged_at timestamptz)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not ((select private.is_staff())
          or p_player_id in (select private.my_player_ids())
          or p_player_id in (select private.my_child_ids())) then
    raise exception 'not your player' using errcode = '42501';
  end if;
  return query
    select e.id, e.team_id, e.event_date, e.ends_at, w.wins, w.created_at
      from (select x.id, x.team_id, x.event_date, private.practice_ends_at(x.event_date, x.start_time, x.end_time) as ends_at
              from public.team_events x
             where x.kind = 'practice' and x.event_date >= date '2026-12-15'
               and x.team_id in (select r.team_id from public.roster_entries r
                                  where r.player_id = p_player_id and r.active
                                    and r.season_id = private.team_current_season(r.team_id))) e
      left join public.practice_wins w on w.player_id = p_player_id and w.event_id = e.id
     where e.ends_at <= now()
     order by e.ends_at desc
     limit 10;
end $$;
select private.expose('private.five_wins(uuid)');

-- Only where pg_cron exists (Supabase); the local test database has no pg_cron and skips this.
do $$
begin
  if exists (select 1 from pg_available_extensions where name = 'pg_cron') then
    create extension if not exists pg_cron;
    perform cron.schedule('five-wins-after-practice', '*/10 * * * *', 'select private.send_five_wins()');
  end if;
end $$;
