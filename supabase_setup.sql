-- =====================================================================
-- Bohao Li Academic Homepage — Global Page Views & One-Time Device Likes
-- Run this entire script ONCE in Supabase -> SQL Editor -> New query -> Run
-- =====================================================================

-- 1. Global counters table (single row: id = 'homepage')
create table if not exists public.site_stats (
    id text primary key,
    views bigint not null default 0,
    likes bigint not null default 0,
    updated_at timestamptz not null default now()
);

insert into public.site_stats (id, views, likes)
values ('homepage', 0, 0)
on conflict (id) do nothing;

-- 2. Per-device deduplication table (each device_id can only like once)
create table if not exists public.site_likes (
    device_id text primary key,
    created_at timestamptz not null default now()
);

-- 3. Enable Row Level Security (block all direct anonymous writes/deletes)
alter table public.site_stats enable row level security;
alter table public.site_likes enable row level security;

-- 4. RPC #1: Read current stats without incrementing views
--    (Used by GitHub Actions 4-day keep-alive so it won't add fake views)
create or replace function public.get_site_stats(p_device_id text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_views bigint := 0;
    v_likes bigint := 0;
    v_liked boolean := false;
    v_dev text := nullif(trim(coalesce(p_device_id, '')), '');
begin
    select views, likes
      into v_views, v_likes
      from public.site_stats
     where id = 'homepage';

    if v_dev is not null then
        select exists(
            select 1 from public.site_likes where device_id = v_dev
        ) into v_liked;
    end if;

    return jsonb_build_object(
        'views', coalesce(v_views, 0),
        'likes', coalesce(v_likes, 0),
        'liked', v_liked
    );
end;
$$;

-- 5. RPC #2: Atomically increment global Page Views (+1) and return stats
create or replace function public.record_page_view(p_device_id text default null)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_views bigint := 0;
    v_likes bigint := 0;
    v_liked boolean := false;
    v_dev text := nullif(trim(coalesce(p_device_id, '')), '');
begin
    insert into public.site_stats (id, views, likes, updated_at)
    values ('homepage', 1, 0, now())
    on conflict (id) do update
        set views = public.site_stats.views + 1,
            updated_at = now()
    returning views, likes into v_views, v_likes;

    if v_dev is not null then
        select exists(
            select 1 from public.site_likes where device_id = v_dev
        ) into v_liked;
    end if;

    return jsonb_build_object(
        'views', coalesce(v_views, 0),
        'likes', coalesce(v_likes, 0),
        'liked', v_liked
    );
end;
$$;

-- 6. RPC #3: Strictly record ONE like per device_id and return global total
create or replace function public.record_site_like(p_device_id text)
returns jsonb
language plpgsql
security definer
set search_path = public
as $$
declare
    v_dev text := trim(coalesce(p_device_id, ''));
    v_inserted integer := 0;
    v_views bigint := 0;
    v_likes bigint := 0;
begin
    if char_length(v_dev) < 8 or char_length(v_dev) > 128 then
        raise exception 'Invalid device_id';
    end if;

    insert into public.site_likes (device_id)
    values (v_dev)
    on conflict (device_id) do nothing;

    get diagnostics v_inserted = row_count;

    if v_inserted > 0 then
        insert into public.site_stats (id, views, likes, updated_at)
        values ('homepage', 0, 1, now())
        on conflict (id) do update
            set likes = public.site_stats.likes + 1,
                updated_at = now()
        returning views, likes into v_views, v_likes;
    else
        select views, likes
          into v_views, v_likes
          from public.site_stats
         where id = 'homepage';
    end if;

    return jsonb_build_object(
        'views', coalesce(v_views, 0),
        'likes', coalesce(v_likes, 0),
        'liked', true,
        'newly_liked', (v_inserted > 0)
    );
end;
$$;

-- 7. Grant RPC execute permissions to public web visitors (anon & authenticated)
grant usage on schema public to anon, authenticated;
grant execute on function public.get_site_stats(text) to anon, authenticated;
grant execute on function public.record_page_view(text) to anon, authenticated;
grant execute on function public.record_site_like(text) to anon, authenticated;
