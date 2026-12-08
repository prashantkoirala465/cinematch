-- CineMatch: Supabase Auth + Postgres as a Graph Database via pgRouting
-- Run this migration in the Supabase SQL Editor (or via `supabase db push`).

create extension if not exists pgcrypto;
create extension if not exists postgis cascade;
create extension if not exists pgrouting cascade;

-- ---------------------------------------------------------------------------
-- 1. User profiles
-- ---------------------------------------------------------------------------
create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  display_name text not null default 'Movie Fan',
  avatar_url text,
  created_at timestamptz not null default now()
);

alter table public.profiles enable row level security;

create policy "Profiles are viewable by authenticated users"
  on public.profiles for select
  to authenticated
  using (true);

create policy "Users can update own profile"
  on public.profiles for update
  to authenticated
  using (auth.uid() = id)
  with check (auth.uid() = id);

create policy "Users can insert own profile"
  on public.profiles for insert
  to authenticated
  with check (auth.uid() = id);

-- ---------------------------------------------------------------------------
-- 2. Graph vertices & weighted edges (abusing pgRouting as a movie graph DB)
-- ---------------------------------------------------------------------------
create table if not exists public.graph_nodes (
  id bigint generated always as identity primary key,
  node_type text not null check (node_type in ('user', 'movie', 'genre', 'person', 'era')),
  external_key text not null unique,
  label text not null,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create index if not exists idx_graph_nodes_type on public.graph_nodes(node_type);

create table if not exists public.graph_edges (
  id bigint generated always as identity primary key,
  source bigint not null references public.graph_nodes(id) on delete cascade,
  target bigint not null references public.graph_nodes(id) on delete cascade,
  cost double precision not null check (cost > 0),
  reverse_cost double precision not null default -1,
  edge_type text not null check (
    edge_type in ('liked', 'superliked', 'passed', 'has_genre', 'directed_by', 'starring', 'released_in')
  ),
  metadata jsonb not null default '{}'::jsonb,
  updated_at timestamptz not null default now(),
  unique (source, target, edge_type)
);

create index if not exists idx_graph_edges_source on public.graph_edges(source);
create index if not exists idx_graph_edges_target on public.graph_edges(target);
create index if not exists idx_graph_edges_type on public.graph_edges(edge_type);

alter table public.graph_nodes enable row level security;
alter table public.graph_edges enable row level security;

create policy "Graph nodes readable by authenticated users"
  on public.graph_nodes for select
  to authenticated
  using (true);

create policy "Graph edges readable by authenticated users"
  on public.graph_edges for select
  to authenticated
  using (true);

-- ---------------------------------------------------------------------------
-- 3. Movies cache + Duo Match rooms, members, swipes, matches
-- ---------------------------------------------------------------------------
create table if not exists public.movies (
  tmdb_id bigint primary key,
  title text not null,
  release_date text not null default '',
  poster_path text,
  backdrop_path text,
  overview text not null default '',
  vote_average double precision not null default 0,
  vote_count integer not null default 0,
  original_language text not null default 'en',
  genres jsonb not null default '[]'::jsonb,
  updated_at timestamptz not null default now()
);

alter table public.movies enable row level security;

create policy "Movies readable by everyone"
  on public.movies for select
  using (true);

create table if not exists public.rooms (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  host_id uuid not null references auth.users(id) on delete cascade,
  status text not null default 'active' check (status in ('active', 'completed', 'expired')),
  genre_slug text,
  lane text not null default 'popular',
  deck_tmdb_ids bigint[] not null default '{}',
  created_at timestamptz not null default now(),
  expires_at timestamptz not null default (now() + interval '24 hours')
);

create index if not exists idx_rooms_code on public.rooms(code);

alter table public.rooms enable row level security;

create policy "Authenticated users can read active rooms"
  on public.rooms for select
  to authenticated
  using (true);

create policy "Authenticated users can create rooms"
  on public.rooms for insert
  to authenticated
  with check (auth.uid() = host_id);

create policy "Hosts can update own rooms"
  on public.rooms for update
  to authenticated
  using (auth.uid() = host_id);

create table if not exists public.room_members (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role text not null default 'guest' check (role in ('host', 'guest')),
  display_name text not null,
  joined_at timestamptz not null default now(),
  primary key (room_id, user_id)
);

alter table public.room_members enable row level security;

create policy "Room members viewable by authenticated users"
  on public.room_members for select
  to authenticated
  using (true);

create policy "Users can join rooms as themselves"
  on public.room_members for insert
  to authenticated
  with check (auth.uid() = user_id);

create table if not exists public.room_swipes (
  room_id uuid not null references public.rooms(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  tmdb_id bigint not null,
  action text not null check (action in ('pass', 'like', 'superlike')),
  created_at timestamptz not null default now(),
  primary key (room_id, user_id, tmdb_id)
);

create index if not exists idx_room_swipes_room_movie on public.room_swipes(room_id, tmdb_id);

alter table public.room_swipes enable row level security;

create policy "Room members can view room swipes"
  on public.room_swipes for select
  to authenticated
  using (
    exists (
      select 1 from public.room_members rm
      where rm.room_id = room_swipes.room_id and rm.user_id = auth.uid()
    )
  );

create policy "Users can record own room swipes"
  on public.room_swipes for insert
  to authenticated
  with check (
    auth.uid() = user_id
    and exists (
      select 1 from public.room_members rm
      where rm.room_id = room_swipes.room_id and rm.user_id = auth.uid()
    )
  );

create policy "Users can update own room swipes"
  on public.room_swipes for update
  to authenticated
  using (auth.uid() = user_id)
  with check (auth.uid() = user_id);

create table if not exists public.matches (
  id uuid primary key default gen_random_uuid(),
  room_id uuid not null references public.rooms(id) on delete cascade,
  tmdb_id bigint not null,
  score integer not null,
  graph_cost double precision not null,
  bridge_nodes text[] not null default '{}',
  created_at timestamptz not null default now(),
  unique (room_id, tmdb_id)
);

alter table public.matches enable row level security;

create policy "Room members can view matches"
  on public.matches for select
  to authenticated
  using (
    exists (
      select 1 from public.room_members rm
      where rm.room_id = matches.room_id and rm.user_id = auth.uid()
    )
  );

-- Enable Realtime on live room tables
alter publication supabase_realtime add table public.room_members;
alter publication supabase_realtime add table public.room_swipes;
alter publication supabase_realtime add table public.matches;

-- ---------------------------------------------------------------------------
-- 4. Graph Helper Functions & Auth Trigger
-- ---------------------------------------------------------------------------
create or replace function public.ensure_graph_node(
  p_node_type text,
  p_external_key text,
  p_label text,
  p_metadata jsonb default '{}'::jsonb
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_id bigint;
begin
  insert into public.graph_nodes (node_type, external_key, label, metadata)
  values (p_node_type, p_external_key, p_label, coalesce(p_metadata, '{}'::jsonb))
  on conflict (external_key) do update
    set label = excluded.label,
        metadata = excluded.metadata
  returning id into v_id;

  return v_id;
end;
$$;

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
declare
  v_name text;
begin
  v_name := coalesce(
    new.raw_user_meta_data ->> 'display_name',
    split_part(coalesce(new.email, 'player'), '@', 1)
  );

  insert into public.profiles (id, display_name)
  values (new.id, v_name)
  on conflict (id) do nothing;

  perform public.ensure_graph_node('user', 'user:' || new.id::text, v_name, jsonb_build_object('user_id', new.id));
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- ---------------------------------------------------------------------------
-- 5. Index TMDB Film Metadata into pgRouting Graph (movie -> genre/person/era)
-- ---------------------------------------------------------------------------
create or replace function public.upsert_movie_graph(
  p_tmdb_id bigint,
  p_title text,
  p_release_date text,
  p_poster_path text,
  p_backdrop_path text,
  p_overview text,
  p_vote_average double precision,
  p_vote_count integer,
  p_language text,
  p_genres text[],
  p_director text default null,
  p_cast text[] default '{}'
)
returns bigint
language plpgsql
security definer
set search_path = public
as $$
declare
  v_movie_node bigint;
  v_attr_node bigint;
  v_genre text;
  v_actor text;
  v_year integer;
  v_era text;
begin
  insert into public.movies (
    tmdb_id, title, release_date, poster_path, backdrop_path,
    overview, vote_average, vote_count, original_language, genres, updated_at
  )
  values (
    p_tmdb_id, p_title, coalesce(p_release_date, ''), p_poster_path, p_backdrop_path,
    coalesce(p_overview, ''), coalesce(p_vote_average, 0), coalesce(p_vote_count, 0),
    coalesce(p_language, 'en'), to_jsonb(coalesce(p_genres, '{}')), now()
  )
  on conflict (tmdb_id) do update
    set title = excluded.title,
        release_date = excluded.release_date,
        poster_path = excluded.poster_path,
        backdrop_path = excluded.backdrop_path,
        overview = excluded.overview,
        vote_average = excluded.vote_average,
        vote_count = excluded.vote_count,
        genres = excluded.genres,
        updated_at = now();

  v_movie_node := public.ensure_graph_node(
    'movie',
    'movie:' || p_tmdb_id::text,
    p_title,
    jsonb_build_object('tmdb_id', p_tmdb_id, 'rating', p_vote_average)
  );

  -- Genre edges (bidirectional cost 1.0)
  if p_genres is not null then
    foreach v_genre in array p_genres loop
      if length(trim(v_genre)) > 0 then
        v_attr_node := public.ensure_graph_node('genre', 'genre:' || lower(trim(v_genre)), trim(v_genre));
        insert into public.graph_edges (source, target, cost, reverse_cost, edge_type)
        values (v_movie_node, v_attr_node, 1.0, 1.0, 'has_genre')
        on conflict (source, target, edge_type) do nothing;
      end if;
    end loop;
  end if;

  -- Director edge (strong bridge: cost 0.75)
  if p_director is not null and length(trim(p_director)) > 0 then
    v_attr_node := public.ensure_graph_node('person', 'person:' || lower(trim(p_director)), trim(p_director));
    insert into public.graph_edges (source, target, cost, reverse_cost, edge_type)
    values (v_movie_node, v_attr_node, 0.75, 0.75, 'directed_by')
    on conflict (source, target, edge_type) do nothing;
  end if;

  -- Lead cast edges (cost 1.2)
  if p_cast is not null then
    foreach v_actor in array p_cast loop
      if length(trim(v_actor)) > 0 then
        v_attr_node := public.ensure_graph_node('person', 'person:' || lower(trim(v_actor)), trim(v_actor));
        insert into public.graph_edges (source, target, cost, reverse_cost, edge_type)
        values (v_movie_node, v_attr_node, 1.2, 1.2, 'starring')
        on conflict (source, target, edge_type) do nothing;
      end if;
    end loop;
  end if;

  -- Era node edge (cost 1.5)
  if p_release_date is not null and length(p_release_date) >= 4 then
    begin
      v_year := substring(p_release_date from 1 for 4)::integer;
      v_era := case
        when v_year >= 2020 then '2020s'
        when v_year >= 2010 then '2010s'
        when v_year >= 2000 then '2000s'
        else 'Classics'
      end;
      v_attr_node := public.ensure_graph_node('era', 'era:' || lower(v_era), v_era);
      insert into public.graph_edges (source, target, cost, reverse_cost, edge_type)
      values (v_movie_node, v_attr_node, 1.5, 1.5, 'released_in')
      on conflict (source, target, edge_type) do nothing;
    exception when others then
      null;
    end;
  end if;

  return v_movie_node;
end;
$$;

-- ---------------------------------------------------------------------------
-- 6. pgRouting Player-to-Player & Movie Matching Algorithms
-- ---------------------------------------------------------------------------
create or replace function public.pgr_match_players(
  p_room_id uuid,
  p_user_a uuid,
  p_user_b uuid
)
returns table (
  tmdb_id bigint,
  title text,
  compatibility_score integer,
  user_a_cost double precision,
  user_b_cost double precision,
  joint_graph_cost double precision,
  bridge_nodes text[],
  is_mutual_like boolean
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_node_a bigint;
  v_node_b bigint;
  v_deck_ids bigint[];
  v_bridge_labels text[];
begin
  v_node_a := public.ensure_graph_node('user', 'user:' || p_user_a::text, 'Player 1');
  v_node_b := public.ensure_graph_node('user', 'user:' || p_user_b::text, 'Player 2');

  select deck_tmdb_ids into v_deck_ids from public.rooms where id = p_room_id;

  -- Extract top shared taste bridges between both users using pgr_KSP (K-Shortest Paths)
  select coalesce(array_agg(distinct gn.label), '{}')
  into v_bridge_labels
  from (
    select ksp.node
    from pgr_KSP(
      'select id, source, target, cost, reverse_cost from public.graph_edges where edge_type <> ''passed''',
      v_node_a,
      v_node_b,
      4,
      directed => false
    ) ksp
    where ksp.node <> v_node_a and ksp.node <> v_node_b
  ) p
  join public.graph_nodes gn on gn.id = p.node
  where gn.node_type in ('genre', 'person', 'era');

  return query
  with room_movies as (
    select
      m.tmdb_id,
      m.title,
      gn.id as movie_node_id,
      coalesce(sa.action, '') as a_action,
      coalesce(sb.action, '') as b_action
    from unnest(coalesce(v_deck_ids, '{}')) as d(id)
    join public.movies m on m.tmdb_id = d.id
    join public.graph_nodes gn on gn.external_key = 'movie:' || m.tmdb_id::text
    left join public.room_swipes sa
      on sa.room_id = p_room_id and sa.user_id = p_user_a and sa.tmdb_id = m.tmdb_id
    left join public.room_swipes sb
      on sb.room_id = p_room_id and sb.user_id = p_user_b and sb.tmdb_id = m.tmdb_id
  ),
  costs_a as (
    select end_vid, agg_cost
    from pgr_dijkstraCost(
      'select id, source, target, cost, reverse_cost from public.graph_edges where edge_type <> ''passed''',
      v_node_a,
      (select array_agg(movie_node_id) from room_movies),
      directed => false
    )
  ),
  costs_b as (
    select end_vid, agg_cost
    from pgr_dijkstraCost(
      'select id, source, target, cost, reverse_cost from public.graph_edges where edge_type <> ''passed''',
      v_node_b,
      (select array_agg(movie_node_id) from room_movies),
      directed => false
    )
  )
  select
    rm.tmdb_id,
    rm.title,
    least(99, greatest(15,
      round(
        100.0 - (
          (coalesce(ca.agg_cost, 6.0) + coalesce(cb.agg_cost, 6.0) + abs(coalesce(ca.agg_cost, 6.0) - coalesce(cb.agg_cost, 6.0)))
          * 7.5
        )
      )::integer
      + case when rm.a_action in ('like','superlike') and rm.b_action in ('like','superlike') then 12 else 0 end
    )) as compatibility_score,
    coalesce(ca.agg_cost, 6.0) as user_a_cost,
    coalesce(cb.agg_cost, 6.0) as user_b_cost,
    (coalesce(ca.agg_cost, 6.0) + coalesce(cb.agg_cost, 6.0)) as joint_graph_cost,
    v_bridge_labels as bridge_nodes,
    (rm.a_action in ('like', 'superlike') and rm.b_action in ('like', 'superlike')) as is_mutual_like
  from room_movies rm
  left join costs_a ca on ca.end_vid = rm.movie_node_id
  left join costs_b cb on cb.end_vid = rm.movie_node_id
  where rm.a_action <> 'pass' and rm.b_action <> 'pass'
  order by is_mutual_like desc, joint_graph_cost asc;
end;
$$;

-- ---------------------------------------------------------------------------
-- 7. Record Swipe + Update Graph Edges + Trigger Mutual Match via pgRouting
-- ---------------------------------------------------------------------------
create or replace function public.record_room_swipe_graph(
  p_room_id uuid,
  p_tmdb_id bigint,
  p_action text
)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_id uuid := auth.uid();
  v_user_node bigint;
  v_movie_node bigint;
  v_cost double precision;
  v_edge_type text;
  v_partner_id uuid;
  v_partner_liked boolean := false;
  v_match_score integer := 84;
  v_joint_cost double precision := 1.0;
  v_bridges text[] := '{}';
  v_matched boolean := false;
begin
  if v_user_id is null then
    raise exception 'Authentication required';
  end if;

  if not exists (
    select 1 from public.room_members where room_id = p_room_id and user_id = v_user_id
  ) then
    raise exception 'User is not a member of this room';
  end if;

  insert into public.room_swipes (room_id, user_id, tmdb_id, action)
  values (p_room_id, v_user_id, p_tmdb_id, p_action)
  on conflict (room_id, user_id, tmdb_id) do update
    set action = excluded.action,
        created_at = now();

  v_user_node := public.ensure_graph_node('user', 'user:' || v_user_id::text, 'Player');
  v_movie_node := public.ensure_graph_node('movie', 'movie:' || p_tmdb_id::text, 'Movie #' || p_tmdb_id::text);

  v_edge_type := case p_action
    when 'superlike' then 'superliked'
    when 'like' then 'liked'
    else 'passed'
  end;

  v_cost := case p_action
    when 'superlike' then 0.2
    when 'like' then 0.5
    else 8.0
  end;

  -- Remove previous user->movie swipe edge so graph reflects latest decision
  delete from public.graph_edges
  where source = v_user_node
    and target = v_movie_node
    and edge_type in ('liked', 'superliked', 'passed');

  insert into public.graph_edges (source, target, cost, reverse_cost, edge_type)
  values (
    v_user_node,
    v_movie_node,
    v_cost,
    case when p_action = 'pass' then -1 else v_cost end,
    v_edge_type
  );

  if p_action in ('like', 'superlike') then
    select rs.user_id into v_partner_id
    from public.room_swipes rs
    where rs.room_id = p_room_id
      and rs.tmdb_id = p_tmdb_id
      and rs.user_id <> v_user_id
      and rs.action in ('like', 'superlike')
    limit 1;

    if v_partner_id is not null then
      v_matched := true;

      select
        m.compatibility_score,
        m.joint_graph_cost,
        m.bridge_nodes
      into v_match_score, v_joint_cost, v_bridges
      from public.pgr_match_players(p_room_id, v_user_id, v_partner_id) m
      where m.tmdb_id = p_tmdb_id
      limit 1;

      insert into public.matches (room_id, tmdb_id, score, graph_cost, bridge_nodes)
      values (
        p_room_id,
        p_tmdb_id,
        coalesce(v_match_score, 88),
        coalesce(v_joint_cost, 1.0),
        coalesce(v_bridges, '{}')
      )
      on conflict (room_id, tmdb_id) do update
        set score = excluded.score,
            graph_cost = excluded.graph_cost,
            bridge_nodes = excluded.bridge_nodes;
    end if;
  end if;

  return jsonb_build_object(
    'matched', v_matched,
    'score', v_match_score,
    'graph_cost', v_joint_cost,
    'bridge_nodes', v_bridges
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- 8. pgRouting Solo Graph Recommendations via pgr_drivingDistance
-- ---------------------------------------------------------------------------
create or replace function public.pgr_recommend_for_user(
  p_user_id uuid,
  p_limit integer default 12
)
returns table (
  tmdb_id bigint,
  title text,
  agg_cost double precision
)
language plpgsql
security definer
set search_path = public
as $$
declare
  v_user_node bigint;
begin
  v_user_node := public.ensure_graph_node('user', 'user:' || p_user_id::text, 'Player');

  return query
  with already_swiped as (
    select ge.target as movie_node_id
    from public.graph_edges ge
    where ge.source = v_user_node
      and ge.edge_type in ('liked', 'superliked', 'passed')
  ),
  reachable as (
    select dd.node, dd.agg_cost
    from pgr_drivingDistance(
      'select id, source, target, cost, reverse_cost from public.graph_edges where edge_type <> ''passed''',
      v_user_node,
      3.5,
      directed => false
    ) dd
  )
  select
    m.tmdb_id,
    m.title,
    r.agg_cost
  from reachable r
  join public.graph_nodes gn on gn.id = r.node and gn.node_type = 'movie'
  join public.movies m on 'movie:' || m.tmdb_id::text = gn.external_key
  where gn.id not in (select movie_node_id from already_swiped)
  order by r.agg_cost asc, m.vote_average desc
  limit p_limit;
end;
$$;
