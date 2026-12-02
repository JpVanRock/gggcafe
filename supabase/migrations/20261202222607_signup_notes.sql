-- Notes on parent sign-ups (user, 2026-12-02: "Is there a section for a parent to add a note once signed up?" then
-- "Yes, add notes"). Once her family has a time on a sign-up, her parent can leave the coaches a note (500 characters),
-- and change or clear it until the day. The coach can put a question above the box (note_prompt, 200 characters).
--
--   * signup_notes: one note per player per sign-up, kept apart from the slots on purpose: every parent on the team
--     reads the slots, but a note is read only by the staff and that player's own approved parents.
--   * Parents write only through save_signup_note() (her approved parent, on the team's current roster, with a time on
--     it, before the day); an empty note removes it. The note stays with her family's sign-up if she switches times.

alter table public.signup_sheets
  add column note_prompt text check (char_length(note_prompt) <= 200);
comment on column public.signup_sheets.note_prompt is
  'An optional question parents see above their note box ("What would you like to cover?").';

create table public.signup_notes (
  sheet_id   uuid not null references public.signup_sheets (id) on delete cascade,
  player_id  uuid not null references public.players (id) on delete cascade,
  body       text not null check (char_length(btrim(body)) between 1 and 500),
  written_by uuid default auth.uid() references auth.users (id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (sheet_id, player_id)
);
create index signup_notes_player_idx on public.signup_notes (player_id);
comment on table public.signup_notes is
  'A parent''s note to the coaches on a sign-up, one per player: the staff and her own approved parents read it.';

-- staff read (coaches see every note); writes by parents go through save_signup_note
select private.apply_staff_rls('public.signup_notes');
create policy "parents read their daughter's sign-up notes" on public.signup_notes for select to authenticated
  using ((select private.is_parent_of(player_id)));

-- A parent saves (or, empty, removes) her daughter's note on a sign-up she has a time on, until the day.
create function private.save_signup_note(p_sheet_id uuid, p_player_id uuid, p_body text) returns void
language plpgsql volatile security definer set search_path = '' as $$
declare
  v_sheet public.signup_sheets;
  v_body  text := btrim(coalesce(p_body, ''));
begin
  select * into v_sheet from public.signup_sheets where id = p_sheet_id;
  if not found then
    raise exception 'that sign-up is gone' using errcode = 'P0002';
  end if;
  if not private.parent_on_team(p_player_id, v_sheet.team_id) then
    raise exception 'not allowed' using errcode = '42501';
  end if;
  if v_sheet.on_date < private.team_today() then
    raise exception 'that day has passed' using errcode = 'P0013';
  end if;
  if not exists (select 1 from public.signup_slots where sheet_id = p_sheet_id and player_id = p_player_id) then
    raise exception 'pick a time first' using errcode = 'P0015';
  end if;
  if v_body = '' then
    delete from public.signup_notes where sheet_id = p_sheet_id and player_id = p_player_id;
    return;
  end if;
  -- the check constraint keeps it to 500 characters (23514)
  insert into public.signup_notes (sheet_id, player_id, body, written_by, updated_at)
  values (p_sheet_id, p_player_id, v_body, (select auth.uid()), now())
  on conflict (sheet_id, player_id) do update
    set body = excluded.body, written_by = excluded.written_by, updated_at = excluded.updated_at;
end $$;
select private.expose('private.save_signup_note(uuid, uuid, text)');
