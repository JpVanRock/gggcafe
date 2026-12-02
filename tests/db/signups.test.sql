-- Parent sign-ups (2026-12-02; migrations 20261202203800 and 20261202222607, notes). A coach (here an assistant) adds a block of time; the slots
-- are made with it and its date and times can't change. Parents of the team's current players read it; first come,
-- first served: a taken slot raises P0014 for the next family; one slot per daughter (taking another moves her);
-- a past day raises P0013; parents write only through the functions. The email goes to the team's parents through a
-- job, once per 10 minutes. Seed: c1 Avery and c2 Jordan on b1, d2 Casey on b2.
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
create function pg_temp.as_user(id text) returns void
language sql as $$ select set_config('request.jwt.claims', json_build_object('sub', id)::text, false) $$;
grant execute on function pg_temp.as_user(text) to authenticated;

-- 1 assistant, 2 Avery's parent, 3 Avery's other parent, 4 Jordan's parent, 5 Casey's parent (b2)
insert into auth.users (id, email, raw_user_meta_data) values
  ('f8f8f8f8-0000-0000-0000-000000000001', 'su-assistant@example.test', '{}'),
  ('f8f8f8f8-0000-0000-0000-000000000002', 'su-avery-mom@example.test', '{"role": "parent"}'),
  ('f8f8f8f8-0000-0000-0000-000000000003', 'su-avery-dad@example.test', '{"role": "parent"}'),
  ('f8f8f8f8-0000-0000-0000-000000000004', 'su-jordan@example.test', '{"role": "parent"}'),
  ('f8f8f8f8-0000-0000-0000-000000000005', 'su-casey@example.test', '{"role": "parent"}');
insert into public.staff (user_id, display_name, role) values ('f8f8f8f8-0000-0000-0000-000000000001', 'SU Assistant', 'assistant');
insert into public.parent_accounts (user_id, display_name) values
  ('f8f8f8f8-0000-0000-0000-000000000002', 'Avery Mom'), ('f8f8f8f8-0000-0000-0000-000000000003', 'Avery Dad'),
  ('f8f8f8f8-0000-0000-0000-000000000004', 'Jordan Parent'), ('f8f8f8f8-0000-0000-0000-000000000005', 'Casey Parent');
insert into public.parent_links (parent_id, team_id, child_name, player_id, status, decided_at) values
  ('f8f8f8f8-0000-0000-0000-000000000002', '00000000-0000-0000-0000-0000000000b1', 'Avery Lopez', '00000000-0000-0000-0000-0000000000c1', 'approved', now()),
  ('f8f8f8f8-0000-0000-0000-000000000003', '00000000-0000-0000-0000-0000000000b1', 'Avery Lopez', '00000000-0000-0000-0000-0000000000c1', 'approved', now()),
  ('f8f8f8f8-0000-0000-0000-000000000004', '00000000-0000-0000-0000-0000000000b1', 'Jordan Kim', '00000000-0000-0000-0000-0000000000c2', 'approved', now()),
  ('f8f8f8f8-0000-0000-0000-000000000005', '00000000-0000-0000-0000-0000000000b2', 'Casey Ward', '00000000-0000-0000-0000-0000000000d2', 'approved', now());

-- An assistant adds 6:00-7:00 PM in 15-minute slots a week out: four slots, made with it
set role authenticated;
select pg_temp.as_user('f8f8f8f8-0000-0000-0000-000000000001');
insert into public.signup_sheets (team_id, title, on_date, starts, ends, slot_minutes)
values ('00000000-0000-0000-0000-0000000000b1', 'SU Parent meetings', private.team_today() + 7, '18:00', '19:00', 15);
create temp table su as select id from public.signup_sheets where title = 'SU Parent meetings';
grant select on su to authenticated;
select pg_temp.expect('four slots', (select count(*) from public.signup_slots where sheet_id = (select id from su)), 4::bigint);
select pg_temp.expect('the slots run start to end', (select string_agg(starts::text || '-' || ends::text, ' ' order by starts) from public.signup_slots where sheet_id = (select id from su)),
  '18:00:00-18:15:00 18:15:00-18:30:00 18:30:00-18:45:00 18:45:00-19:00:00');
select pg_temp.expect('a 40-minute block in 15s keeps the whole slots only', pg_temp.err($$insert into public.signup_sheets (team_id, title, on_date, starts, ends, slot_minutes)
  values ('00000000-0000-0000-0000-0000000000b1', 'SU Odd', private.team_today() + 7, '18:00', '18:40', 15)$$), '');
select pg_temp.expect('two of them', (select count(*) from public.signup_slots x join public.signup_sheets s on s.id = x.sheet_id where s.title = 'SU Odd'), 2::bigint);
select pg_temp.expect('the end comes after the start', pg_temp.err($$insert into public.signup_sheets (team_id, title, on_date, starts, ends, slot_minutes)
  values ('00000000-0000-0000-0000-0000000000b1', 'SU Bad', private.team_today(), '19:00', '18:00', 15)$$), '23514');
select pg_temp.expect('room for one slot at least', pg_temp.err($$insert into public.signup_sheets (team_id, title, on_date, starts, ends, slot_minutes)
  values ('00000000-0000-0000-0000-0000000000b1', 'SU Bad', private.team_today(), '18:00', '18:10', 15)$$), '23514');
select pg_temp.expect('at most 96 slots', pg_temp.err($$insert into public.signup_sheets (team_id, title, on_date, starts, ends, slot_minutes)
  values ('00000000-0000-0000-0000-0000000000b1', 'SU Bad', private.team_today(), '08:00', '17:00', 5)$$), '23514');
select pg_temp.expect('only the listed increments', pg_temp.err($$insert into public.signup_sheets (team_id, title, on_date, starts, ends, slot_minutes)
  values ('00000000-0000-0000-0000-0000000000b1', 'SU Bad', private.team_today(), '18:00', '19:00', 7)$$), '23514');
select pg_temp.expect('a title', pg_temp.err($$insert into public.signup_sheets (team_id, title, on_date, starts, ends, slot_minutes)
  values ('00000000-0000-0000-0000-0000000000b1', '  ', private.team_today(), '18:00', '19:00', 15)$$), '23514');
select pg_temp.expect('the times stay as saved', pg_temp.err($$update public.signup_sheets set ends = '20:00' where id = (select id from su)$$), '22023');
select pg_temp.expect('so does the date', pg_temp.err($$update public.signup_sheets set on_date = on_date + 1 where id = (select id from su)$$), '22023');
update public.signup_sheets set title = 'SU Parent meetings', location = 'Field house' where id = (select id from su);
select pg_temp.expect('the title and place can change', (select location from public.signup_sheets where id = (select id from su)), 'Field house');
-- a block that's already over
insert into public.signup_sheets (team_id, title, on_date, starts, ends, slot_minutes)
values ('00000000-0000-0000-0000-0000000000b1', 'SU Past', private.team_today() - 1, '18:00', '18:30', 30);
reset role;
create temp table su_slot as
  select row_number() over (order by starts) as n, id from public.signup_slots where sheet_id = (select id from su);
grant select on su_slot to authenticated;
create temp table su_past as
  select x.id from public.signup_slots x join public.signup_sheets s on s.id = x.sheet_id where s.title = 'SU Past';
grant select on su_past to authenticated;

-- Parents of the team read it; a parent on another team doesn't; parents don't write it directly
set role authenticated;
select pg_temp.as_user('f8f8f8f8-0000-0000-0000-000000000002');
select pg_temp.expect('Avery''s parent reads it', (select count(*) from public.signup_sheets where id = (select id from su)), 1::bigint);
select pg_temp.expect('and its slots', (select count(*) from public.signup_slots where sheet_id = (select id from su)), 4::bigint);
select pg_temp.expect('a parent adds no sign-ups', pg_temp.err($$insert into public.signup_sheets (team_id, title, on_date, starts, ends, slot_minutes)
  values ('00000000-0000-0000-0000-0000000000b1', 'SU Mine', private.team_today() + 1, '18:00', '19:00', 15)$$), '42501');
update public.signup_slots set player_id = '00000000-0000-0000-0000-0000000000c1', booked_at = now() where id = (select id from su_slot where n = 1);
reset role;
select pg_temp.expect('a parent can''t take one by hand', (select count(*) from public.signup_slots where id = (select id from su_slot where n = 1) and player_id is not null), 0::bigint);
set role authenticated;
select pg_temp.as_user('f8f8f8f8-0000-0000-0000-000000000005');
select pg_temp.expect('Casey''s parent (b2) doesn''t see it', (select count(*) from public.signup_sheets where id = (select id from su)), 0::bigint);
select pg_temp.expect('nor its slots', (select count(*) from public.signup_slots where sheet_id = (select id from su)), 0::bigint);
select pg_temp.expect('nor takes one for Casey', pg_temp.err($$select public.book_signup_slot((select id from su_slot where n = 1), '00000000-0000-0000-0000-0000000000d2')$$), '42501');

-- First come, first served
select pg_temp.as_user('f8f8f8f8-0000-0000-0000-000000000002');
select public.book_signup_slot((select id from su_slot where n = 1), '00000000-0000-0000-0000-0000000000c1');
select pg_temp.expect('Avery has 6:00', (select player_id::text from public.signup_slots where id = (select id from su_slot where n = 1)), '00000000-0000-0000-0000-0000000000c1');
select pg_temp.expect('booked by her parent', (select booked_by::text from public.signup_slots where id = (select id from su_slot where n = 1)), 'f8f8f8f8-0000-0000-0000-000000000002');
select pg_temp.expect('taking it again is fine', pg_temp.err($$select public.book_signup_slot((select id from su_slot where n = 1), '00000000-0000-0000-0000-0000000000c1')$$), '');
select pg_temp.expect('not for someone else''s daughter', pg_temp.err($$select public.book_signup_slot((select id from su_slot where n = 2), '00000000-0000-0000-0000-0000000000c2')$$), '42501');
select pg_temp.as_user('f8f8f8f8-0000-0000-0000-000000000004');
select pg_temp.expect('6:00 is gone for Jordan''s parent', pg_temp.err($$select public.book_signup_slot((select id from su_slot where n = 1), '00000000-0000-0000-0000-0000000000c2')$$), 'P0014');
select pg_temp.expect('Avery keeps it', (select player_id::text from public.signup_slots where id = (select id from su_slot where n = 1)), '00000000-0000-0000-0000-0000000000c1');
select public.book_signup_slot((select id from su_slot where n = 2), '00000000-0000-0000-0000-0000000000c2');
select pg_temp.expect('Jordan takes 6:15', (select player_id::text from public.signup_slots where id = (select id from su_slot where n = 2)), '00000000-0000-0000-0000-0000000000c2');
select pg_temp.expect('Jordan''s parent can''t give back Avery''s', pg_temp.err($$select public.release_signup_slot((select id from su_slot where n = 1))$$), '42501');

-- One slot per daughter: taking another moves her, from either parent
select pg_temp.as_user('f8f8f8f8-0000-0000-0000-000000000002');
select public.book_signup_slot((select id from su_slot where n = 3), '00000000-0000-0000-0000-0000000000c1');
select pg_temp.expect('Avery moved to 6:30', (select string_agg(n::text, ',' order by n) from su_slot s join public.signup_slots x on x.id = s.id where x.player_id = '00000000-0000-0000-0000-0000000000c1'), '3');
select pg_temp.expect('6:00 is free again', (select player_id from public.signup_slots where id = (select id from su_slot where n = 1)), null::uuid);
select pg_temp.as_user('f8f8f8f8-0000-0000-0000-000000000003');
select public.book_signup_slot((select id from su_slot where n = 4), '00000000-0000-0000-0000-0000000000c1');
select pg_temp.expect('her other parent moved her to 6:45', (select string_agg(n::text, ',' order by n) from su_slot s join public.signup_slots x on x.id = s.id where x.player_id = '00000000-0000-0000-0000-0000000000c1'), '4');
select pg_temp.expect('taking a taken one keeps hers', pg_temp.err($$select public.book_signup_slot((select id from su_slot where n = 2), '00000000-0000-0000-0000-0000000000c1')$$) ||
  (select string_agg(n::text, ',' order by n) from su_slot s join public.signup_slots x on x.id = s.id where x.player_id = '00000000-0000-0000-0000-0000000000c1'), 'P00144');
select public.release_signup_slot((select id from su_slot where n = 4));
select pg_temp.expect('her parent gives it back', (select count(*) from public.signup_slots where sheet_id = (select id from su) and player_id = '00000000-0000-0000-0000-0000000000c1'), 0::bigint);
select pg_temp.expect('a day that''s over can''t be booked', pg_temp.err($$select public.book_signup_slot((select id from su_past), '00000000-0000-0000-0000-0000000000c1')$$), 'P0013');
select pg_temp.expect('a parent can''t email the team', pg_temp.err($$select public.email_signup_sheet((select id from su))$$), '42501');
reset role;

-- A coach frees any slot, and emails the parents: one job, not two for a second click
set role authenticated;
select pg_temp.as_user('f8f8f8f8-0000-0000-0000-000000000001');
select public.release_signup_slot((select id from su_slot where n = 2));
select pg_temp.expect('the coach freed Jordan''s', (select count(*) from public.signup_slots where sheet_id = (select id from su) and player_id is not null), 0::bigint);
select pg_temp.expect('three b1 parents to email', public.email_signup_sheet((select id from su)), 3);
select pg_temp.expect('a second click is the same email', public.email_signup_sheet((select id from su)), 3);
select pg_temp.expect('marked emailed', (select emailed_at is not null from public.signup_sheets where id = (select id from su)), true);
reset role;
select pg_temp.expect('one job', (select count(*) from private.jobs where kind = 'email.signup_sheet' and payload ->> 'sheet_id' = (select id::text from su)), 1::bigint);
select pg_temp.expect('it says who sent it', (select payload ->> 'sender' from private.jobs where kind = 'email.signup_sheet' and payload ->> 'sheet_id' = (select id::text from su)), 'SU Assistant');
insert into vault.decrypted_secrets (name, decrypted_secret) values ('jobs_secret', 'su-test-secret-0123456789abcdefghijklmnop');
select pg_temp.expect('the worker gets the addresses', (select recipients from private.jobs_signup_sheet_email('su-test-secret-0123456789abcdefghijklmnop', (select id from su))),
  array['su-avery-dad@example.test', 'su-avery-mom@example.test', 'su-jordan@example.test']);
select pg_temp.expect('and how many are open', (select open_slots from private.jobs_signup_sheet_email('su-test-secret-0123456789abcdefghijklmnop', (select id from su))), 4);
select pg_temp.expect('not without the secret', pg_temp.err($$select * from private.jobs_signup_sheet_email('wrong', (select id from su))$$) <> '', true);
delete from vault.decrypted_secrets where name = 'jobs_secret';

-- Notes (migration 20261202222607): once her family has a time, her parent leaves the coaches a note; only the
-- staff and her own parents read it; it stays when she switches times; empty removes it; not after the day
set role authenticated;
select pg_temp.as_user('f8f8f8f8-0000-0000-0000-000000000002');
select pg_temp.expect('no note before a time', pg_temp.err($$select public.save_signup_note((select id from su), '00000000-0000-0000-0000-0000000000c1', 'Hi')$$), 'P0015');
select public.book_signup_slot((select id from su_slot where n = 1), '00000000-0000-0000-0000-0000000000c1');
select public.save_signup_note((select id from su), '00000000-0000-0000-0000-0000000000c1', '  Her changeup, please.  ');
select pg_temp.expect('the note, trimmed', (select body from public.signup_notes where sheet_id = (select id from su)), 'Her changeup, please.');
select pg_temp.expect('500 characters at most', pg_temp.err(format($f$select public.save_signup_note((select id from su), '00000000-0000-0000-0000-0000000000c1', %L)$f$, repeat('x', 501))), '23514');
select pg_temp.expect('not for someone else''s daughter', pg_temp.err($$select public.save_signup_note((select id from su), '00000000-0000-0000-0000-0000000000c2', 'x')$$), '42501');
select pg_temp.expect('a parent can''t write one by hand', pg_temp.err($$insert into public.signup_notes (sheet_id, player_id, body) values ((select id from su), '00000000-0000-0000-0000-0000000000c1', 'x')$$), '42501');
select public.book_signup_slot((select id from su_slot where n = 2), '00000000-0000-0000-0000-0000000000c1');
select pg_temp.expect('the note stays when she switches', (select count(*) from public.signup_notes where sheet_id = (select id from su)), 1::bigint);
select pg_temp.as_user('f8f8f8f8-0000-0000-0000-000000000003');
select pg_temp.expect('her other parent reads it', (select body from public.signup_notes where sheet_id = (select id from su)), 'Her changeup, please.');
select pg_temp.as_user('f8f8f8f8-0000-0000-0000-000000000004');
select pg_temp.expect('another family doesn''t', (select count(*) from public.signup_notes where sheet_id = (select id from su)), 0::bigint);
select pg_temp.as_user('f8f8f8f8-0000-0000-0000-000000000001');
select pg_temp.expect('the coaches read it', (select count(*) from public.signup_notes where sheet_id = (select id from su)), 1::bigint);
update public.signup_sheets set note_prompt = 'What would you like to cover?' where id = (select id from su);
select pg_temp.expect('the coach''s question', (select note_prompt from public.signup_sheets where id = (select id from su)), 'What would you like to cover?');
select pg_temp.expect('a short question', pg_temp.err(format($f$update public.signup_sheets set note_prompt = %L where id = (select id from su)$f$, repeat('x', 201))), '23514');
select pg_temp.as_user('f8f8f8f8-0000-0000-0000-000000000002');
select public.save_signup_note((select id from su), '00000000-0000-0000-0000-0000000000c1', '   ');
select pg_temp.expect('an empty note removes it', (select count(*) from public.signup_notes where sheet_id = (select id from su)), 0::bigint);
select pg_temp.expect('no notes once the day is over', pg_temp.err($$select public.save_signup_note((select s.id from public.signup_sheets s where s.title = 'SU Past'), '00000000-0000-0000-0000-0000000000c1', 'x')$$), 'P0013');
reset role;

-- Removing a sign-up removes its slots
set role authenticated;
select pg_temp.as_user('f8f8f8f8-0000-0000-0000-000000000001');
delete from public.signup_sheets where title like 'SU %';
reset role;
select pg_temp.expect('slots go with it', (select count(*) from public.signup_slots where sheet_id = (select id from su)), 0::bigint);

-- Clean up
select set_config('request.jwt.claims', '', false);
delete from private.jobs where kind = 'email.signup_sheet';
delete from public.signup_sheets where title like 'SU %';
delete from public.parent_links where parent_id::text like 'f8f8f8f8-%';
delete from public.parent_accounts where user_id::text like 'f8f8f8f8-%';
delete from public.staff where user_id::text like 'f8f8f8f8-%';
delete from auth.users where id::text like 'f8f8f8f8-%';
