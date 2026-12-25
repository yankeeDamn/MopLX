-- ============================================================
--  MopLX — Supabase schema. Safe to run again on an existing project.
--  Run the whole file in Supabase → SQL Editor, then add your admin:
--    insert into public.admin_users (email) values ('you@example.com');
-- ============================================================
create extension if not exists pgcrypto;

create table if not exists public.resources (
  id           uuid primary key default gen_random_uuid(),
  slug         text unique not null,
  title        text not null,
  description  text not null default '',
  category     text not null default '',
  type         text not null default 'free' check (type in ('free','paid')),
  image        text not null default '',
  content      text not null default '',
  published_at date not null default current_date,
  read_time    text not null default '5 min read',
  price        numeric,
  is_published boolean not null default true,
  author_email text,
  featured     boolean not null default false,
  views        bigint not null default 0,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);
-- Visual editor document. When null, `content` (Markdown) is shown.
alter table public.resources add column if not exists content_json jsonb;

create table if not exists public.media (
  id          uuid primary key default gen_random_uuid(),
  resource_id uuid references public.resources(id) on delete set null,
  url         text not null,
  type        text not null check (type in ('image','video')),
  filename    text not null,
  size_bytes  bigint,
  mime_type   text,
  created_at  timestamptz not null default now()
);
alter table public.media add column if not exists alt text not null default '';
alter table public.media add column if not exists path text not null default '';

create table if not exists public.admin_users (
  id         uuid primary key default gen_random_uuid(),
  email      text unique not null,
  role       text not null default 'admin' check (role in ('admin','editor','viewer')),
  created_at timestamptz not null default now()
);

create table if not exists public.analytics (
  id          uuid primary key default gen_random_uuid(),
  resource_id uuid not null references public.resources(id) on delete cascade,
  event_type  text not null check (event_type in ('view','share','click')),
  platform    text,
  created_at  timestamptz not null default now()
);

create table if not exists public.subscribers (
  id                uuid primary key default gen_random_uuid(),
  email             text unique not null,
  unsubscribe_token uuid not null default gen_random_uuid(),
  confirmed         boolean not null default false,
  subscribed_at     timestamptz not null default now(),
  unsubscribed_at   timestamptz
);
alter table public.subscribers add column if not exists confirm_token uuid not null default gen_random_uuid();
alter table public.subscribers add column if not exists confirm_sent_at timestamptz;

create table if not exists public.issues (
  id           uuid primary key default gen_random_uuid(),
  slug         text unique not null,
  subject      text not null default '',
  preheader    text not null default '',
  content      jsonb not null default '{"type":"doc","content":[]}',
  status       text not null default 'draft' check (status in ('draft','scheduled','sending','sent','failed')),
  show_on_web  boolean not null default true,
  scheduled_at timestamptz,
  sent_at      timestamptz,
  created_at   timestamptz not null default now(),
  updated_at   timestamptz not null default now()
);

create table if not exists public.issue_versions (
  id         uuid primary key default gen_random_uuid(),
  issue_id   uuid not null references public.issues(id) on delete cascade,
  subject    text not null,
  content    jsonb not null,
  created_at timestamptz not null default now()
);

create table if not exists public.issue_sends (
  id            uuid primary key default gen_random_uuid(),
  issue_id      uuid not null references public.issues(id) on delete cascade,
  subscriber_id uuid not null references public.subscribers(id) on delete cascade,
  batch_no      int not null,
  status        text not null default 'pending' check (status in ('pending','sending','sent','failed','skipped')),
  provider_id   text,
  error         text,
  claimed_at    timestamptz,
  first_claimed_at timestamptz,
  sent_at       timestamptz,
  delivered_at  timestamptz,
  opened_at     timestamptz,
  clicked_at    timestamptz,
  bounced_at    timestamptz,
  unique (issue_id, subscriber_id)
);

create index if not exists idx_resources_published_at on public.resources (published_at desc);
create index if not exists idx_analytics_resource_id on public.analytics (resource_id);
create index if not exists idx_issue_sends_queue on public.issue_sends (issue_id, status, batch_no);
create index if not exists idx_issue_sends_provider on public.issue_sends (provider_id);
create index if not exists idx_issue_versions_issue on public.issue_versions (issue_id, created_at desc);

create or replace function public.set_updated_at() returns trigger language plpgsql as $$
begin new.updated_at = now(); return new; end; $$;
drop trigger if exists trg_resources_updated_at on public.resources;
create trigger trg_resources_updated_at before update on public.resources
  for each row execute function public.set_updated_at();
drop trigger if exists trg_issues_updated_at on public.issues;
create trigger trg_issues_updated_at before update on public.issues
  for each row execute function public.set_updated_at();

-- ─── Who is an admin ─────────────────────────────────────────
create or replace function public.is_admin() returns boolean
language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.admin_users
    where lower(email) = lower(coalesce(auth.jwt() ->> 'email', ''))
      and role in ('admin','editor')
  );
$$;

-- ─── Row level security ──────────────────────────────────────
-- Only admins can touch tables through the public API. Public pages read
-- through the server (service role), which filters drafts and paid text.
do $$
declare p record; t text;
begin
  for p in select policyname, tablename from pg_policies
    where schemaname = 'public' and tablename in
      ('resources','media','admin_users','analytics','subscribers','issues','issue_versions','issue_sends')
  loop
    execute format('drop policy %I on public.%I', p.policyname, p.tablename);
  end loop;
  foreach t in array array['resources','media','analytics','subscribers','issues','issue_versions','issue_sends','admin_users']
  loop
    execute format('alter table public.%I enable row level security', t);
    if t <> 'admin_users' then
      execute format('create policy "Admins only" on public.%I for all to authenticated using (public.is_admin()) with check (public.is_admin())', t);
    end if;
  end loop;
end $$;
create policy "Admins read admin_users" on public.admin_users for select to authenticated using (public.is_admin());

-- ─── Functions ───────────────────────────────────────────────
create or replace function public.increment_views(resource_uuid uuid) returns void language sql as $$
  update public.resources set views = views + 1 where id = resource_uuid;
$$;

create or replace function public.get_resource_stats(resource_uuid uuid)
returns table (views_count bigint, shares_count bigint, facebook_shares bigint, linkedin_shares bigint, twitter_shares bigint)
language sql stable as $$
  select
    count(*) filter (where event_type = 'view'),
    count(*) filter (where event_type = 'share'),
    count(*) filter (where event_type = 'share' and platform = 'facebook'),
    count(*) filter (where event_type = 'share' and platform = 'linkedin'),
    count(*) filter (where event_type = 'share' and platform = 'twitter')
  from public.analytics where resource_id = resource_uuid;
$$;

-- Lock an issue and queue one row per active subscriber, in batches of 100.
-- Returns the number queued, or -1 if the issue was already queued or sent.
create or replace function public.queue_issue(p_issue uuid) returns int language plpgsql as $$
declare n int;
begin
  update public.issues set status = 'sending' where id = p_issue and status in ('draft','scheduled');
  if not found then return -1; end if;
  insert into public.issue_sends (issue_id, subscriber_id, batch_no)
  select p_issue, id, ((row_number() over (order by subscribed_at, id)) - 1) / 100
  from public.subscribers where confirmed and unsubscribed_at is null
  on conflict do nothing;
  get diagnostics n = row_count;
  return n;
end; $$;

-- Hand one whole batch to a single worker. A batch stuck for 5 minutes is
-- retried with the same idempotency key; after 23 hours it is marked failed
-- because the email provider no longer remembers the key.
create or replace function public.claim_issue_batch(p_issue uuid)
returns table (send_id uuid, batch int, email text, unsubscribe_token uuid)
language plpgsql as $$
#variable_conflict use_column
declare b int;
begin
  perform pg_advisory_xact_lock(hashtext(p_issue::text));
  update public.issue_sends set status = 'failed', error = 'Outcome unknown; not retried'
    where issue_id = p_issue and status = 'sending' and first_claimed_at < now() - interval '23 hours';
  update public.issue_sends s set status = 'skipped'
    from public.subscribers u
    where s.issue_id = p_issue and s.status = 'pending' and u.id = s.subscriber_id and u.unsubscribed_at is not null;
  select min(batch_no) into b from public.issue_sends
    where issue_id = p_issue
      and (status = 'pending' or (status = 'sending' and claimed_at < now() - interval '5 minutes'));
  if b is null then return; end if;
  update public.issue_sends
    set status = 'sending', claimed_at = now(), first_claimed_at = coalesce(first_claimed_at, now())
    where issue_id = p_issue and batch_no = b and status in ('pending','sending');
  return query
    select s.id, s.batch_no, u.email, u.unsubscribe_token
    from public.issue_sends s join public.subscribers u on u.id = s.subscriber_id
    where s.issue_id = p_issue and s.batch_no = b and s.status = 'sending'
    order by s.id;
end; $$;

create or replace function public.issue_stats(p_issue uuid)
returns table (total bigint, pending bigint, sent bigint, failed bigint, delivered bigint, opened bigint, clicked bigint, bounced bigint)
language sql stable as $$
  select count(*),
    count(*) filter (where status in ('pending','sending')),
    count(*) filter (where status = 'sent'),
    count(*) filter (where status = 'failed'),
    count(delivered_at), count(opened_at), count(clicked_at), count(bounced_at)
  from public.issue_sends where issue_id = p_issue;
$$;

revoke execute on function public.increment_views(uuid), public.queue_issue(uuid), public.claim_issue_batch(uuid) from public, anon, authenticated;
grant execute on function public.increment_views(uuid), public.queue_issue(uuid), public.claim_issue_batch(uuid) to service_role;

-- ─── Storage buckets and policies ────────────────────────────
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types) values
  ('images','images', true, 10485760, array['image/jpeg','image/png','image/gif','image/webp']),
  ('videos','videos', true, 52428800, array['video/mp4','video/webm','video/ogg'])
on conflict (id) do update set public = excluded.public,
  file_size_limit = excluded.file_size_limit, allowed_mime_types = excluded.allowed_mime_types;

drop policy if exists "MopLX admins manage media files" on storage.objects;
create policy "MopLX admins manage media files" on storage.objects for all to authenticated
  using (bucket_id in ('images','videos') and public.is_admin())
  with check (bucket_id in ('images','videos') and public.is_admin());
