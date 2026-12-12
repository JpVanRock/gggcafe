-- =============================================================================
-- GGG.Cafe — Mentors' contact details on the Dugout's Mentors tab, for admins (user, 2026-12-11: "show the mentor
-- contact info in the Dugout mentors list too")
--
-- admin_mentor_contacts() returns every mentor's sign-in email and the phone they gave (at sign-up, or on their
-- mentor page; metadata `phone`, display text only, migration 20261210230113). Admins only, like admin_account():
-- mentors are told only the site admins see their phone, so head coaches don't get it.
-- =============================================================================

create function private.admin_mentor_contacts()
returns table (user_id uuid, email text, phone text)
language plpgsql stable security definer set search_path = '' as $$
begin
  if not (select private.is_admin()) then
    raise exception 'only admins' using errcode = '42501';
  end if;
  return query
    select m.user_id, u.email::text, nullif(left(trim(u.raw_user_meta_data ->> 'phone'), 30), '')
      from public.mentors m
      join auth.users u on u.id = m.user_id;
end $$;

select private.expose('private.admin_mentor_contacts()');
