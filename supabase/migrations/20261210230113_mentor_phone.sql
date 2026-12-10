-- =============================================================================
-- GGG.Cafe — A mentor's phone number (user, 2026-12-10: "The admin needs to see the profile of mentors including
-- contact information name, phone number, email, players they mentor", then "add the phone number when signing up")
--
-- Mentor sign-up now asks for a phone number. It goes in the account's user metadata with the name and specialty
-- (display text: it never decides access), and admins read it on the View as page through admin_account(), which
-- already returns the email and sign-in facts. Nobody else can read another account's metadata. Accounts made
-- before today have none ("Not given").
-- As in migration 20261112011925, plus 'phone' (at most 30 characters, as the sign-up form takes it).
-- =============================================================================

create or replace function private.admin_account(p_user uuid) returns jsonb
language plpgsql stable security definer set search_path = '' as $$
declare
  v_row jsonb;
begin
  if not (select private.is_admin()) then
    raise exception 'only admins' using errcode = '42501';
  end if;
  select to_jsonb(u) into v_row from auth.users u where u.id = p_user;
  if v_row is null then
    return null;
  end if;
  return jsonb_build_object(
    'id', p_user,
    'email', v_row ->> 'email',
    'created_at', v_row ->> 'created_at',
    'confirmed_at', v_row ->> 'email_confirmed_at',
    'last_sign_in_at', v_row ->> 'last_sign_in_at',
    'display_name', v_row -> 'raw_user_meta_data' ->> 'display_name',
    'signed_up_as', v_row -> 'raw_user_meta_data' ->> 'role',
    'phone', nullif(left(trim(v_row -> 'raw_user_meta_data' ->> 'phone'), 30), '')
  );
end $$;
