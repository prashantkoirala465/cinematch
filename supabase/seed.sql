-- Seed two confirmed test accounts for Duo Match testing:
--   1. prashant@gmail.com / test@123
--   2. aaska@gmail.com    / test@123
-- Run in Supabase Dashboard -> SQL Editor.

create extension if not exists pgcrypto;

do $$
declare
  v_user record;
  v_user_id uuid;
begin
  set local search_path = public, extensions, auth;

  for v_user in
    select *
    from (
      values
        ('prashant@gmail.com', 'Prashant', 'test@123'),
        ('aaska@gmail.com',    'Aaska',    'test@123')
    ) as t(email, display_name, plain_password)
  loop
    -- Remove any half-created / unconfirmed prior attempt for this email
    delete from auth.users where email = v_user.email;

    v_user_id := gen_random_uuid();

    insert into auth.users (
      instance_id,
      id,
      aud,
      role,
      email,
      encrypted_password,
      email_confirmed_at,
      raw_app_meta_data,
      raw_user_meta_data,
      created_at,
      updated_at,
      confirmation_token,
      email_change,
      email_change_token_new,
      recovery_token
    )
    values (
      '00000000-0000-0000-0000-000000000000',
      v_user_id,
      'authenticated',
      'authenticated',
      v_user.email,
      crypt(v_user.plain_password, gen_salt('bf')),
      now(),
      '{"provider":"email","providers":["email"]}'::jsonb,
      jsonb_build_object('display_name', v_user.display_name),
      now(),
      now(),
      '',
      '',
      '',
      ''
    );

    insert into auth.identities (
      id,
      user_id,
      provider_id,
      identity_data,
      provider,
      last_sign_in_at,
      created_at,
      updated_at
    )
    values (
      gen_random_uuid(),
      v_user_id,
      v_user_id::text,
      jsonb_build_object(
        'sub', v_user_id::text,
        'email', v_user.email,
        'email_verified', true,
        'phone_verified', false
      ),
      'email',
      now(),
      now(),
      now()
    );
  end loop;
end
$$;
