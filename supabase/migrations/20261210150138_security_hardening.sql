-- Security hardening. Apply with the Supabase CLI or SQL editor.
-- Do not add policies on bookings, booking_addons, or dispatch_logs.
-- Those tables stay deny-all for anon and authenticated (RLS on, no policies).

-- Sequences: Supabase grants usage, select, and update on new sequences to
-- anon and authenticated. usage and update both allow nextval, and select
-- allows currval, so drop every privilege, not only usage. Postgres also
-- grants execute on new functions to PUBLIC, which anon and authenticated
-- inherit, and Supabase grants execute to those roles directly. Revoke both
-- or set_updated_at stays callable. Trigger execution does not need that
-- grant; the trigger was authorized when it was created.
revoke all on sequence public.booking_reference_seq from PUBLIC, anon, authenticated;
grant usage, select, update on sequence public.booking_reference_seq to service_role;

revoke execute on function public.set_updated_at() from PUBLIC, anon, authenticated;

-- Public date check. Returns true when an active venue has no deposit_paid
-- or confirmed booking on that date, false when it does, and null when the
-- slug is not an active venue. Holding statuses must match
-- HOLDING_STATUSES in src/services/availability.service.ts and the partial
-- unique index bookings_one_hold_per_venue_date.
create function public.venue_date_is_available(
  p_venue_slug text,
  p_event_date date
)
returns boolean
language sql
stable
security definer
set search_path = ''
as $$
  select case
    when not exists (
      select 1
      from public.venues
      where slug = p_venue_slug
        and status = 'active'::public.listing_status
    ) then null
    else not exists (
      select 1
      from public.bookings
      where venue_id = (
        select id
        from public.venues
        where slug = p_venue_slug
          and status = 'active'::public.listing_status
      )
        and event_date = p_event_date
        and status in (
          'deposit_paid'::public.booking_status,
          'confirmed'::public.booking_status
        )
    )
  end;
$$;

revoke all on function public.venue_date_is_available(text, date) from PUBLIC, anon, authenticated;
grant execute on function public.venue_date_is_available(text, date) to anon, authenticated;

comment on function public.venue_date_is_available(text, date) is
  'Public availability probe. True or false for an active venue, null if the slug is not active. Returns no booking rows.';

-- One row per hashed subject. The window resets in place, so the table
-- grows with distinct callers rather than with every request. Keys are
-- HMAC digests produced by the app; this function never sees raw IPs or phones.
create table public.rate_limit_buckets (
  bucket_key text primary key,
  window_start timestamptz not null,
  hit_count integer not null check (hit_count > 0 and hit_count <= 1000000)
);

alter table public.rate_limit_buckets enable row level security;

revoke all on table public.rate_limit_buckets from PUBLIC, anon, authenticated;
grant select, insert, update, delete on table public.rate_limit_buckets to service_role;

create function public.consume_rate_limit(
  p_key text,
  p_limit integer,
  p_window_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_window timestamptz;
  v_count integer;
begin
  if p_key is null or p_key !~ '^[a-z0-9-]{1,40}:[0-9a-f]{64}$' then
    raise exception 'invalid rate limit key';
  end if;
  if p_limit is null or p_limit < 1 or p_limit > 1000 then
    raise exception 'invalid rate limit';
  end if;
  if p_window_seconds is null or p_window_seconds < 1 or p_window_seconds > 86400 then
    raise exception 'invalid rate limit window';
  end if;

  -- Fixed window aligned to epoch, matching consumeFixedWindow in src/lib/rate-limit.ts.
  v_window := to_timestamp(
    floor(extract(epoch from clock_timestamp()) / p_window_seconds) * p_window_seconds
  );

  insert into public.rate_limit_buckets as buckets (bucket_key, window_start, hit_count)
  values (p_key, v_window, 1)
  on conflict (bucket_key) do update
    set
      hit_count = case
        when buckets.window_start = excluded.window_start
          then least(buckets.hit_count + 1, 1000000)
        else 1
      end,
      window_start = excluded.window_start
  returning hit_count into v_count;

  return v_count <= p_limit;
end;
$$;

revoke all on function public.consume_rate_limit(text, integer, integer) from PUBLIC, anon, authenticated;
grant execute on function public.consume_rate_limit(text, integer, integer) to service_role;

comment on function public.consume_rate_limit(text, integer, integer) is
  'Atomic fixed-window counter for server actions. Service role only. Returns true when the call is still inside the limit.';
