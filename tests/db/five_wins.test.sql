-- Five wins after practice, Team Reset Words and the Lesson 9 T-chart (user, 2026-12-15; migrations
-- 20261215153923 + 20261215153926). After a practice ends, every player's own login gets an alert for three hours
-- (private.send_five_wins); she logs five wins for her own team's practices; her parents and staff read them,
-- mentors don't. Seed: c1 Avery #7 and c2 Jordan #21 on team b1. Own users and practices, removed at the end.
create function pg_temp.expect(label text, actual anycompatible, expected anycompatible) returns void
language plpgsql as $$
begin
  if actual is distinct from expected then
    raise exception 'FAIL %: expected %, got %', label, expected, actual;
  end if;
end $$;
grant execute on function pg_temp.expect(text, anycompatible, anycompatible) to authenticated;
create function pg_temp.err(stmt text) returns text
language plpgsql as $$
begin
  execute stmt;
  return '';
exception when others then
  return sqlstate;
end $$;
grant execute on function pg_temp.err(text) to authenticated;

insert into auth.users (id, email, raw_user_meta_data) values
  ('f5f5f5f5-0000-0000-0000-000000000001', 'fw-avery@example.test', '{"role": "player"}'),
  ('f5f5f5f5-0000-0000-0000-000000000002', 'fw-parent@example.test', '{"role": "parent"}'),
  ('f5f5f5f5-0000-0000-0000-000000000003', 'fw-coach@example.test', '{}'),
  ('f5f5f5f5-0000-0000-0000-000000000004', 'fw-mentor@example.test', '{"role": "mentor"}');
insert into public.staff (user_id, display_name, role) values ('f5f5f5f5-0000-0000-0000-000000000003', 'FW Coach', 'coach');
insert into public.player_claims (user_id, team_id, season_id, roster_entry_id, typed_name, typed_jersey, status)
select 'f5f5f5f5-0000-0000-0000-000000000001', r.team_id, r.season_id, r.id, 'Avery Lopez', '7', 'approved'
  from public.roster_entries r where r.player_id = '00000000-0000-0000-0000-0000000000c1';
insert into public.parent_accounts (user_id, display_name) values ('f5f5f5f5-0000-0000-0000-000000000002', 'FW Parent');
insert into public.parent_links (parent_id, team_id, child_name, player_id, status, decided_at) values
  ('f5f5f5f5-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000b1', 'Avery Lopez', '00000000-0000-0000-0000-0000000000c1', 'approved', now());
insert into public.mentors (user_id, display_name) values ('f5f5f5f5-0000-0000-0000-000000000004', 'FW Mentor');
insert into public.mentor_links (mentor_id, player_id, status) values ('f5f5f5f5-0000-0000-0000-000000000004', '00000000-0000-0000-0000-0000000000c1', 'approved');

-- A practice that ended an hour ago (no start time: it ends at its end time), one that ended five hours ago, and one
-- later today that hasn't ended (times in the team's time zone)
insert into public.team_events (id, team_id, kind, title, event_date, start_time, end_time)
select 'f5f5f5f5-0000-0000-0000-0000000000e1', '00000000-0000-0000-0000-0000000000b1', 'practice', 'FW just ended',
       (t - interval '1 hour')::date, null, (t - interval '1 hour')::time
  from (select now() at time zone 'America/New_York' as t) n;
insert into public.team_events (id, team_id, kind, title, event_date, start_time, end_time)
select 'f5f5f5f5-0000-0000-0000-0000000000e2', '00000000-0000-0000-0000-0000000000b1', 'practice', 'FW long over',
       (t - interval '5 hours')::date, null, (t - interval '5 hours')::time
  from (select now() at time zone 'America/New_York' as t) n;
insert into public.team_events (id, team_id, kind, title, event_date, start_time, end_time)
select 'f5f5f5f5-0000-0000-0000-0000000000e3', '00000000-0000-0000-0000-0000000000b1', 'practice', 'FW still to come',
       (t + interval '2 hours')::date, null, (t + interval '2 hours')::time
  from (select now() at time zone 'America/New_York' as t) n;

-- The alert: one for her login, for the practice that just ended, gone three hours after it ended; never twice
select pg_temp.expect('an alert goes out', (select private.send_five_wins()) >= 1, true);
select pg_temp.expect('her alert, for that practice', (
  select count(*) from public.notifications
   where user_id = 'f5f5f5f5-0000-0000-0000-000000000001' and kind = 'five-wins'
     and href = '/players/00000000-0000-0000-0000-0000000000c1/mental/five-wins?practice=f5f5f5f5-0000-0000-0000-0000000000e1'), 1::bigint);
select pg_temp.expect('none for the old or the coming practice', (
  select count(*) from public.notifications where user_id = 'f5f5f5f5-0000-0000-0000-000000000001' and kind = 'five-wins'), 1::bigint);
select pg_temp.expect('it goes away three hours after practice', (
  select expires_at between now() + interval '1 hour 59 minutes' and now() + interval '2 hours 1 minute'
    from public.notifications where user_id = 'f5f5f5f5-0000-0000-0000-000000000001' and kind = 'five-wins'), true);
select private.send_five_wins();
select pg_temp.expect('never twice', (
  select count(*) from public.notifications where user_id = 'f5f5f5f5-0000-0000-0000-000000000001' and kind = 'five-wins'), 1::bigint);

-- Avery: the bell counts it; her practices; she logs her own five wins, not Jordan's
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"f5f5f5f5-0000-0000-0000-000000000001"}', false);
select pg_temp.expect('the bell counts it', public.unread_notifications(), 1);
select pg_temp.expect('her practice is listed, not logged', (
  select wins is null from public.five_wins('00000000-0000-0000-0000-0000000000c1') where event_id = 'f5f5f5f5-0000-0000-0000-0000000000e1'), true);
select pg_temp.expect('a practice that hasn''t ended isn''t', (
  select count(*) from public.five_wins('00000000-0000-0000-0000-0000000000c1') where event_id = 'f5f5f5f5-0000-0000-0000-0000000000e3'), 0::bigint);
insert into public.practice_wins (player_id, event_id, practice_on, wins)
select '00000000-0000-0000-0000-0000000000c1', 'f5f5f5f5-0000-0000-0000-0000000000e1', current_date,
       array['Cutoffs', 'Dugout energy', 'Ran hard', 'Reset after the error', 'Backhands'];
select pg_temp.expect('logged', (
  select cardinality(wins) from public.five_wins('00000000-0000-0000-0000-0000000000c1') where event_id = 'f5f5f5f5-0000-0000-0000-0000000000e1'), 5);
select pg_temp.expect('five, not four', pg_temp.err($$insert into public.practice_wins (player_id, event_id, practice_on, wins) values ('00000000-0000-0000-0000-0000000000c1', 'f5f5f5f5-0000-0000-0000-0000000000e2', current_date, array['a', 'b', 'c', 'd'])$$), '23514');
select pg_temp.expect('not Jordan''s', pg_temp.err($$insert into public.practice_wins (player_id, event_id, practice_on, wins) values ('00000000-0000-0000-0000-0000000000c2', 'f5f5f5f5-0000-0000-0000-0000000000e2', current_date, array['a', 'b', 'c', 'd', 'e'])$$), '42501');
select pg_temp.expect('not Jordan''s practices list', pg_temp.err($$select * from public.five_wins('00000000-0000-0000-0000-0000000000c2')$$), '42501');
reset role;

-- Gone once it's past its three hours
update public.notifications set expires_at = now() - interval '1 minute'
 where user_id = 'f5f5f5f5-0000-0000-0000-000000000001' and kind = 'five-wins';
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"f5f5f5f5-0000-0000-0000-000000000001"}', false);
select pg_temp.expect('the bell drops it after three hours', public.unread_notifications(), 0);
reset role;

-- Her parent and her coach read her wins; her mentor doesn't
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"f5f5f5f5-0000-0000-0000-000000000002"}', false);
select pg_temp.expect('parent reads them', (select count(*) from public.practice_wins where player_id = '00000000-0000-0000-0000-0000000000c1'), 1::bigint);
select pg_temp.expect('parent reads her list', (select count(*) from public.five_wins('00000000-0000-0000-0000-0000000000c1') where wins is not null), 1::bigint);
select pg_temp.expect('parent can''t write them', pg_temp.err($$insert into public.practice_wins (player_id, event_id, practice_on, wins) values ('00000000-0000-0000-0000-0000000000c1', 'f5f5f5f5-0000-0000-0000-0000000000e2', current_date, array['a', 'b', 'c', 'd', 'e'])$$), '42501');
select set_config('request.jwt.claims', '{"sub":"f5f5f5f5-0000-0000-0000-000000000003"}', false);
select pg_temp.expect('coach reads them', (select count(*) from public.practice_wins where player_id = '00000000-0000-0000-0000-0000000000c1'), 1::bigint);
select set_config('request.jwt.claims', '{"sub":"f5f5f5f5-0000-0000-0000-000000000004"}', false);
select pg_temp.expect('mentor reads none', (select count(*) from public.practice_wins), 0::bigint);
select pg_temp.expect('mentor gets no list', pg_temp.err($$select * from public.five_wins('00000000-0000-0000-0000-0000000000c1')$$), '42501');
reset role;

-- Mental GP off for the team's players (Switchboard): no alert
delete from public.notifications where user_id = 'f5f5f5f5-0000-0000-0000-000000000001';
delete from public.practice_wins where player_id = '00000000-0000-0000-0000-0000000000c1';
insert into public.team_features_off (team_id, feature) values ('00000000-0000-0000-0000-0000000000b1', 'player.mental');
select private.send_five_wins();
select pg_temp.expect('no alert with the Mental GP off', (
  select count(*) from public.notifications where user_id = 'f5f5f5f5-0000-0000-0000-000000000001'), 0::bigint);
delete from public.team_features_off where team_id = '00000000-0000-0000-0000-0000000000b1' and feature = 'player.mental';

-- Team Reset Words: three at most; the T-chart's sides have a limit
create temp table saved_reset as select reset_words from public.team_culture where team_id = '00000000-0000-0000-0000-0000000000b1';
update public.team_culture set reset_words = array['Flush it', 'Breathe', 'Attack'] where team_id = '00000000-0000-0000-0000-0000000000b1';
set role authenticated;
select set_config('request.jwt.claims', '{"sub":"f5f5f5f5-0000-0000-0000-000000000001"}', false);
select pg_temp.expect('she reads her team''s reset words', (select array_to_string(reset_words, ' / ') from public.team_culture where team_id = '00000000-0000-0000-0000-0000000000b1'), 'Flush it / Breathe / Attack');
select pg_temp.expect('a T-chart side too long', pg_temp.err($$insert into public.mental_game_plans (player_id, poison_words) values ('00000000-0000-0000-0000-0000000000c1', repeat('x', 501)) on conflict (player_id) do update set poison_words = excluded.poison_words$$), '23514');
reset role;
select pg_temp.expect('four reset words', pg_temp.err($$update public.team_culture set reset_words = array['a', 'b', 'c', 'd'] where team_id = '00000000-0000-0000-0000-0000000000b1'$$), '23514');
update public.team_culture set reset_words = (select reset_words from saved_reset) where team_id = '00000000-0000-0000-0000-0000000000b1';

-- Clean up
select set_config('request.jwt.claims', '', false);
delete from public.notifications where user_id::text like 'f5f5f5f5-%';
delete from public.practice_wins where player_id = '00000000-0000-0000-0000-0000000000c1';
delete from public.team_events where id::text like 'f5f5f5f5-%';
delete from public.mentor_links where mentor_id = 'f5f5f5f5-0000-0000-0000-000000000004';
delete from public.mentors where user_id = 'f5f5f5f5-0000-0000-0000-000000000004';
delete from public.parent_links where parent_id = 'f5f5f5f5-0000-0000-0000-000000000002';
delete from public.parent_accounts where user_id = 'f5f5f5f5-0000-0000-0000-000000000002';
delete from public.player_claims where user_id::text like 'f5f5f5f5-%';
delete from public.staff where user_id::text like 'f5f5f5f5-%';
delete from auth.users where id::text like 'f5f5f5f5-%';
