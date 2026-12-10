-- Solo swipes belong to the account, not to a room. They keep the taste
-- profile across sessions and feed the same pgRouting graph the room matcher
-- uses, so a player's history improves compatibility before a room exists.

create table if not exists interactions (
  user_id uuid not null references users (id) on delete cascade,
  tmdb_id bigint not null,
  action text not null check (action in ('pass', 'like', 'superlike')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  primary key (user_id, tmdb_id)
);

create index if not exists idx_interactions_user_updated
  on interactions (user_id, updated_at desc);

-- ---------------------------------------------------------------------------
-- Record or change a solo swipe and mirror it into the graph.
-- ---------------------------------------------------------------------------
create or replace function record_user_interaction(
  p_user_id uuid,
  p_tmdb_id bigint,
  p_action text
)
returns void
language plpgsql
as $$
declare
  v_user_node bigint;
  v_movie_node bigint;
  v_cost double precision;
  v_edge_type text;
begin
  if p_action not in ('pass', 'like', 'superlike') then
    raise exception 'Invalid swipe action';
  end if;

  insert into interactions (user_id, tmdb_id, action)
  values (p_user_id, p_tmdb_id, p_action)
  on conflict (user_id, tmdb_id) do update
    set action = excluded.action,
        updated_at = now();

  v_user_node := ensure_graph_node('user', 'user:' || p_user_id::text, 'Player');
  v_movie_node := ensure_graph_node('movie', 'movie:' || p_tmdb_id::text, 'Movie #' || p_tmdb_id::text);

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

  delete from graph_edges
  where source = v_user_node
    and target = v_movie_node
    and edge_type in ('liked', 'superliked', 'passed');

  insert into graph_edges (source, target, cost, reverse_cost, edge_type)
  values (
    v_user_node,
    v_movie_node,
    v_cost,
    case when p_action = 'pass' then -1 else v_cost end,
    v_edge_type
  );
end;
$$;

-- ---------------------------------------------------------------------------
-- Undo a solo swipe: drop the interaction, then restore the graph edge from
-- the latest room swipe for the same film, if one exists.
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
  v_latest_action text;
  v_cost double precision;
  v_edge_type text;
begin
  delete from interactions where user_id = p_user_id and tmdb_id = p_tmdb_id;

  v_user_node := ensure_graph_node('user', 'user:' || p_user_id::text, 'Player');
  v_movie_node := ensure_graph_node('movie', 'movie:' || p_tmdb_id::text, 'Movie #' || p_tmdb_id::text);

  delete from graph_edges
  where source = v_user_node
    and target = v_movie_node
    and edge_type in ('liked', 'superliked', 'passed');

  select action into v_latest_action
  from room_swipes
  where user_id = p_user_id and tmdb_id = p_tmdb_id
  order by created_at desc
  limit 1;

  if v_latest_action is not null then
    v_edge_type := case v_latest_action
      when 'superlike' then 'superliked'
      when 'like' then 'liked'
      else 'passed'
    end;

    v_cost := case v_latest_action
      when 'superlike' then 0.2
      when 'like' then 0.5
      else 8.0
    end;

    insert into graph_edges (source, target, cost, reverse_cost, edge_type)
    values (
      v_user_node,
      v_movie_node,
      v_cost,
      case when v_latest_action = 'pass' then -1 else v_cost end,
      v_edge_type
    );
  end if;
end;
$$;
