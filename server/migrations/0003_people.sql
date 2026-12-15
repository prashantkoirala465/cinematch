-- CineMatch now matches people on movie taste instead of matching films inside
-- shared rooms. Rooms, room swipes and room matches are removed; the solo
-- interaction history stays and becomes each person's taste profile.

drop table if exists matches cascade;
drop table if exists room_swipes cascade;
drop table if exists room_members cascade;
drop table if exists rooms cascade;

drop function if exists record_room_swipe_graph(uuid, uuid, bigint, text);
drop function if exists pgr_match_players(uuid, uuid, uuid);

-- ---------------------------------------------------------------------------
-- 1. Public profile and onboarding answers
-- ---------------------------------------------------------------------------
create table if not exists profiles (
  user_id uuid primary key references users (id) on delete cascade,
  birth_date date,
  gender text check (gender in ('woman', 'man', 'nonbinary')),
  interested_in text check (interested_in in ('women', 'men', 'everyone')),
  city text,
  languages text[] not null default '{}',
  occupation text,
  bio text,
  photo_url text,
  photo_data bytea,
  photo_mime text,
  photo_updated_at timestamptz,
  onboarding_completed_at timestamptz,
  updated_at timestamptz not null default now()
);

create index if not exists idx_profiles_onboarded
  on profiles (onboarding_completed_at desc nulls last);

-- ---------------------------------------------------------------------------
-- 2. Person-to-person swipes and mutual matches
-- ---------------------------------------------------------------------------
create table if not exists person_swipes (
  swiper_id uuid not null references users (id) on delete cascade,
  target_id uuid not null references users (id) on delete cascade,
  action text not null check (action in ('pass', 'like')),
  created_at timestamptz not null default now(),
  primary key (swiper_id, target_id),
  check (swiper_id <> target_id)
);

create index if not exists idx_person_swipes_target
  on person_swipes (target_id, action);

create table if not exists person_matches (
  id uuid primary key default gen_random_uuid(),
  user_a uuid not null references users (id) on delete cascade,
  user_b uuid not null references users (id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (user_a, user_b),
  check (user_a < user_b)
);

create index if not exists idx_person_matches_user_a on person_matches (user_a);
create index if not exists idx_person_matches_user_b on person_matches (user_b);

-- ---------------------------------------------------------------------------
-- 3. Undo only affects the solo interaction. The room fallback is gone.
-- ---------------------------------------------------------------------------
create or replace function delete_user_interaction(
  p_user_id uuid,
  p_tmdb_id bigint
)
returns void
language plpgsql
as $$
declare
  v_user_node bigint;
  v_movie_node bigint;
begin
  delete from interactions where user_id = p_user_id and tmdb_id = p_tmdb_id;

  v_user_node := ensure_graph_node('user', 'user:' || p_user_id::text, 'Player');
  v_movie_node := ensure_graph_node('movie', 'movie:' || p_tmdb_id::text, 'Movie #' || p_tmdb_id::text);

  delete from graph_edges
  where source = v_user_node
    and target = v_movie_node
    and edge_type in ('liked', 'superliked', 'passed');
end;
$$;
