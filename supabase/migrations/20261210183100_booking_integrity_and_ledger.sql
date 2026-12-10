-- Booking integrity and the payments ledger.
-- Run 20261210183000_booking_status_expired.sql first, as its own script.
--
-- Quote holds: QUOTE_HOLD_HOURS (24) in src/lib/booking-policy.ts. The app
-- writes hold_expires_at when a quote is sent. A quoting row holds the date
-- only while that timestamp is still in the future, so expiry is correct at
-- read and insert time and does not need a cron.
--
-- Lead time: MIN_BOOKING_LEAD_DAYS = 1 in src/lib/booking-policy.ts and in
-- public.min_booking_lead_days(). The event date must be at least that many
-- Africa/Nairobi calendar days after today (no past dates, no same-day).
--
-- expire_lapsed_quote_holds() flips lapsed quotes to expired. Availability
-- does not depend on it. The owner can schedule it later; the app also calls
-- it when bookings are read or moved, so the status column catches up.
--
-- Payments are written by server code using the secret key (service_role).
-- anon and authenticated have no privileges and no policies. mpesa_daraja is
-- reserved for the STK Push provider and is not used yet.
--
-- Refund execution (M-Pesa B2C) is out of scope. cancel_booking records a
-- refund_pending row when a deposit is owed. An admin marks it refunded.

-- MIN_BOOKING_LEAD_DAYS = 1 (src/lib/booking-policy.ts).
create function public.min_booking_lead_days()
returns integer
language sql
immutable
set search_path = ''
as $$
  select 1;
$$;

comment on function public.min_booking_lead_days() is
  'MIN_BOOKING_LEAD_DAYS = 1. Keep equal to src/lib/booking-policy.ts. Whole Africa/Nairobi calendar days required between today and the event.';

revoke all on function public.min_booking_lead_days() from PUBLIC, anon, authenticated;
grant execute on function public.min_booking_lead_days() to service_role;

alter table public.bookings
  add column hold_expires_at timestamptz;

comment on column public.bookings.hold_expires_at is
  'When a quoting booking stops holding the venue date. The app sets this to now() plus QUOTE_HOLD_HOURS (24) when the quote is sent. Null means the row is not a timed hold.';

create index bookings_quote_hold_idx
  on public.bookings (venue_id, event_date, hold_expires_at)
  where status = 'quoting'::public.booking_status;

-- True for a paid hold, or for a quote whose hold_expires_at is still ahead.
-- An expired quote does not hold the date, even if its status is still quoting.
create function public.booking_date_is_held(
  p_status public.booking_status,
  p_hold_expires_at timestamptz
)
returns boolean
language sql
stable
set search_path = ''
as $$
  select p_status in (
      'deposit_paid'::public.booking_status,
      'confirmed'::public.booking_status
    )
    or (
      p_status = 'quoting'::public.booking_status
      and p_hold_expires_at is not null
      and p_hold_expires_at > now()
    );
$$;

revoke all on function public.booking_date_is_held(public.booking_status, timestamptz)
  from PUBLIC, anon, authenticated;
grant execute on function public.booking_date_is_held(public.booking_status, timestamptz)
  to service_role;

-- Replaces the probe from 20261210150138. Same signature and grants.
-- Past dates and today in Africa/Nairobi are not available. An active quote
-- hold blocks the date; a lapsed one does not.
create or replace function public.venue_date_is_available(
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
    else
      p_event_date >= (timezone('Africa/Nairobi', now()))::date
        + public.min_booking_lead_days()
      and not exists (
        select 1
        from public.bookings
        where venue_id = (
          select id
          from public.venues
          where slug = p_venue_slug
            and status = 'active'::public.listing_status
        )
          and event_date = p_event_date
          and public.booking_date_is_held(status, hold_expires_at)
      )
  end;
$$;

revoke all on function public.venue_date_is_available(text, date)
  from PUBLIC, anon, authenticated;
grant execute on function public.venue_date_is_available(text, date)
  to anon, authenticated, service_role;

comment on function public.venue_date_is_available(text, date) is
  'Public availability probe. False for past dates, today in Africa/Nairobi, and dates with a paid booking or an unexpired quote hold. Null when the slug is not an active venue.';

create type public.payment_kind as enum ('deposit', 'refund');

create type public.payment_status as enum (
  'pending',
  'succeeded',
  'failed',
  'cancelled',
  'refund_pending',
  'refunded'
);

-- mpesa_daraja is unused until the STK Push provider is added.
create type public.payment_provider as enum ('simulated', 'mpesa_daraja');

create table public.payments (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  kind public.payment_kind not null,
  amount_kes integer not null check (amount_kes > 0),
  status public.payment_status not null,
  provider public.payment_provider not null,
  provider_reference text,
  idempotency_key text not null unique check (char_length(idempotency_key) between 8 and 200),
  raw_response jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  constraint payments_status_matches_kind check (
    (
      kind = 'deposit'::public.payment_kind
      and status in (
        'pending'::public.payment_status,
        'succeeded'::public.payment_status,
        'failed'::public.payment_status,
        'cancelled'::public.payment_status
      )
    )
    or (
      kind = 'refund'::public.payment_kind
      and status in (
        'refund_pending'::public.payment_status,
        'refunded'::public.payment_status,
        'failed'::public.payment_status,
        'cancelled'::public.payment_status
      )
    )
  )
);

comment on table public.payments is
  'Deposit and refund ledger. The balance due on the day is not a row here. Writes go through service_role. anon has no access.';

create index payments_booking_id_idx on public.payments (booking_id);

create unique index payments_one_succeeded_deposit_idx
  on public.payments (booking_id)
  where kind = 'deposit'::public.payment_kind
    and status = 'succeeded'::public.payment_status;

create unique index payments_one_refund_idx
  on public.payments (booking_id)
  where kind = 'refund'::public.payment_kind
    and status in (
      'refund_pending'::public.payment_status,
      'refunded'::public.payment_status
    );

create trigger payments_set_updated_at
  before update on public.payments
  for each row execute function public.set_updated_at();

alter table public.payments enable row level security;

revoke all on table public.payments from PUBLIC, anon, authenticated;
grant select, insert, update, delete on table public.payments to service_role;

-- Status machine matches TRANSITIONS in src/lib/booking-status.ts.
-- quoting -> expired is system-only. deposit_paid requires a succeeded
-- deposit row, so the booking cannot skip the ledger. A second live hold
-- on the same venue and date raises DATE_HELD (23505). The partial unique
-- index bookings_one_hold_per_venue_date still backs paid holds.
create function public.guard_booking_write()
returns trigger
language plpgsql
set search_path = ''
as $$
begin
  if tg_op = 'INSERT' then
    if new.status <> 'inquiry'::public.booking_status then
      raise exception 'ILLEGAL_STATUS' using errcode = '23514';
    end if;
  elsif new.status is distinct from old.status then
    if not (
      (old.status = 'inquiry'::public.booking_status and new.status in (
        'quoting'::public.booking_status,
        'cancelled'::public.booking_status
      ))
      or (old.status = 'quoting'::public.booking_status and new.status in (
        'deposit_paid'::public.booking_status,
        'cancelled'::public.booking_status,
        'expired'::public.booking_status
      ))
      or (old.status = 'deposit_paid'::public.booking_status and new.status in (
        'confirmed'::public.booking_status,
        'cancelled'::public.booking_status
      ))
      or (old.status = 'confirmed'::public.booking_status and new.status = 'cancelled'::public.booking_status)
    ) then
      raise exception 'ILLEGAL_STATUS' using errcode = '23514';
    end if;
  end if;

  if tg_op = 'UPDATE'
    and new.status = 'quoting'::public.booking_status
    and old.status is distinct from 'quoting'::public.booking_status
    and new.hold_expires_at is null
  then
    raise exception 'HOLD_REQUIRED' using errcode = '23514';
  end if;

  if tg_op = 'UPDATE'
    and new.status = 'deposit_paid'::public.booking_status
    and old.status is distinct from 'deposit_paid'::public.booking_status
    and not exists (
      select 1
      from public.payments
      where booking_id = new.id
        and kind = 'deposit'::public.payment_kind
        and status = 'succeeded'::public.payment_status
    )
  then
    raise exception 'DEPOSIT_REQUIRED' using errcode = '23514';
  end if;

  if public.booking_date_is_held(new.status, new.hold_expires_at) then
    perform pg_advisory_xact_lock(
      hashtextextended(new.venue_id::text || '|' || new.event_date::text, 0)
    );
    if exists (
      select 1
      from public.bookings
      where venue_id = new.venue_id
        and event_date = new.event_date
        and id is distinct from new.id
        and public.booking_date_is_held(status, hold_expires_at)
    ) then
      raise exception 'DATE_HELD' using errcode = '23505';
    end if;
  end if;

  return new;
end;
$$;


revoke all on function public.guard_booking_write() from PUBLIC, anon, authenticated;

create trigger bookings_guard_write
  before insert or update on public.bookings
  for each row execute function public.guard_booking_write();

-- Moves lapsed quotes to expired. Safe to run repeatedly. Schedule it if you
-- want the status column updated between visits; reads of availability do
-- not need it because they check hold_expires_at.
create function public.expire_lapsed_quote_holds()
returns integer
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_count integer;
begin
  update public.bookings
  set status = 'expired'::public.booking_status
  where status = 'quoting'::public.booking_status
    and hold_expires_at is not null
    and hold_expires_at <= now();

  get diagnostics v_count = row_count;
  return v_count;
end;
$$;

revoke all on function public.expire_lapsed_quote_holds() from PUBLIC, anon, authenticated;
grant execute on function public.expire_lapsed_quote_holds() to service_role;

comment on function public.expire_lapsed_quote_holds() is
  'Sets quoting bookings to expired once hold_expires_at has passed. Availability already ignores those rows. Optional to schedule. Safe to run repeatedly.';

-- Booking, add-ons, and the dispatch log commit together or not at all.
-- Service role only. Validates lead time, capacity, required in-house
-- catering, and that the date is not already held.
create function public.create_booking_request(
  p_venue_id uuid,
  p_client_name text,
  p_client_phone text,
  p_event_date date,
  p_guest_count integer,
  p_event_type text,
  p_total_client_kes integer,
  p_total_internal_cost_kes integer,
  p_addons jsonb,
  p_messages jsonb
)
returns jsonb
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_catering public.catering_mode;
  v_capacity integer;
  v_status public.listing_status;
  v_id uuid;
  v_reference text;
begin
  if p_client_name is null or length(btrim(p_client_name)) < 2
    or p_client_phone is null or length(p_client_phone) < 10
    or p_event_type is null or length(btrim(p_event_type)) < 2
    or p_guest_count is null or p_guest_count < 1
    or p_total_client_kes is null or p_total_client_kes < 0
    or p_total_internal_cost_kes is null or p_total_internal_cost_kes < 0
    or p_event_date is null
  then
    raise exception 'BOOKING_INVALID' using errcode = '22023';
  end if;

  if p_addons is not null and jsonb_typeof(p_addons) <> 'array' then
    raise exception 'ADDONS_INVALID' using errcode = '22023';
  end if;
  if p_messages is not null and jsonb_typeof(p_messages) <> 'array' then
    raise exception 'MESSAGES_INVALID' using errcode = '22023';
  end if;

  select in_house_catering, capacity_max, status
  into v_catering, v_capacity, v_status
  from public.venues
  where id = p_venue_id;

  if not found or v_status <> 'active'::public.listing_status then
    raise exception 'VENUE_UNAVAILABLE' using errcode = 'P0001';
  end if;

  if p_guest_count > v_capacity then
    raise exception 'TOO_MANY_GUESTS' using errcode = 'P0001';
  end if;

  if p_event_date < (timezone('Africa/Nairobi', now()))::date + public.min_booking_lead_days() then
    raise exception 'LEAD_TIME' using errcode = 'P0001';
  end if;

  if v_catering = 'required'::public.catering_mode
    and not exists (
      select 1
      from jsonb_array_elements(coalesce(p_addons, '[]'::jsonb)) as elem
      where elem->>'category' = 'catering'
        and elem->>'fulfillment_type' = 'venue_included'
    )
  then
    raise exception 'CATERING_REQUIRED' using errcode = 'P0001';
  end if;

  perform pg_advisory_xact_lock(
    hashtextextended(p_venue_id::text || '|' || p_event_date::text, 0)
  );

  if exists (
    select 1
    from public.bookings
    where venue_id = p_venue_id
      and event_date = p_event_date
      and public.booking_date_is_held(status, hold_expires_at)
  ) then
    raise exception 'DATE_HELD' using errcode = '23505';
  end if;

  insert into public.bookings (
    venue_id,
    client_name,
    client_phone,
    event_date,
    guest_count,
    event_type,
    total_client_kes,
    total_internal_cost_kes
  )
  values (
    p_venue_id,
    p_client_name,
    p_client_phone,
    p_event_date,
    p_guest_count,
    p_event_type,
    p_total_client_kes,
    p_total_internal_cost_kes
  )
  returning id, reference_code into v_id, v_reference;

  insert into public.booking_addons (
    booking_id,
    category,
    fulfillment_type,
    vendor_id,
    client_price_kes,
    partner_cost_kes
  )
  select
    v_id,
    (elem->>'category')::public.vendor_category,
    (elem->>'fulfillment_type')::public.fulfillment_type,
    nullif(elem->>'vendor_id', '')::uuid,
    coalesce((elem->>'client_price_kes')::integer, 0),
    coalesce((elem->>'partner_cost_kes')::integer, 0)
  from jsonb_array_elements(coalesce(p_addons, '[]'::jsonb)) as elem;

  insert into public.dispatch_logs (
    booking_id,
    recipient_type,
    channel,
    message_payload
  )
  select
    v_id,
    (elem->>'recipient_type')::public.recipient_type,
    coalesce(
      (elem->>'channel')::public.dispatch_channel,
      'simulated_whatsapp'::public.dispatch_channel
    ),
    replace(
      coalesce(elem->'message_payload', '{}'::jsonb)::text,
      '{{reference}}',
      v_reference
    )::jsonb
  from jsonb_array_elements(coalesce(p_messages, '[]'::jsonb)) as elem;

  return jsonb_build_object('id', v_id, 'reference_code', v_reference);
end;
$$;

revoke all on function public.create_booking_request(
  uuid, text, text, date, integer, text, integer, integer, jsonb, jsonb
) from PUBLIC, anon, authenticated;
grant execute on function public.create_booking_request(
  uuid, text, text, date, integer, text, integer, integer, jsonb, jsonb
) to service_role;

comment on function public.create_booking_request(
  uuid, text, text, date, integer, text, integer, integer, jsonb, jsonb
) is
  'Inserts a booking, its add-ons, and its dispatch log in one transaction. Service role only.';

-- Cancels a booking and, when the caller says a deposit is owed back,
-- records one refund_pending row. The 7-day rule lives in
-- depositRefundDecision (src/lib/booking-policy.ts). This function checks
-- that the amount matches a succeeded deposit and that the status allows it.
create function public.cancel_booking(
  p_booking_id uuid,
  p_from_status public.booking_status,
  p_record_refund boolean,
  p_refund_amount_kes integer,
  p_refund_idempotency_key text,
  p_provider public.payment_provider
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_status public.booking_status;
begin
  select status
  into v_status
  from public.bookings
  where id = p_booking_id
  for update;

  if not found or v_status is distinct from p_from_status then
    return false;
  end if;

  if p_record_refund then
    if v_status not in (
      'deposit_paid'::public.booking_status,
      'confirmed'::public.booking_status
    ) then
      raise exception 'REFUND_NOT_OWED' using errcode = '23514';
    end if;
    if p_refund_amount_kes is null or p_refund_amount_kes <= 0
      or p_refund_idempotency_key is null
      or char_length(p_refund_idempotency_key) < 8
    then
      raise exception 'REFUND_NOT_OWED' using errcode = '23514';
    end if;
    if not exists (
      select 1
      from public.payments
      where booking_id = p_booking_id
        and kind = 'deposit'::public.payment_kind
        and status = 'succeeded'::public.payment_status
        and amount_kes = p_refund_amount_kes
    ) then
      raise exception 'REFUND_NOT_OWED' using errcode = '23514';
    end if;
  end if;

  update public.bookings
  set status = 'cancelled'::public.booking_status
  where id = p_booking_id;

  if p_record_refund then
    insert into public.payments (
      booking_id,
      kind,
      amount_kes,
      status,
      provider,
      idempotency_key
    )
    values (
      p_booking_id,
      'refund'::public.payment_kind,
      p_refund_amount_kes,
      'refund_pending'::public.payment_status,
      p_provider,
      p_refund_idempotency_key
    )
    on conflict (idempotency_key) do nothing;
  end if;

  return true;
end;
$$;

revoke all on function public.cancel_booking(
  uuid, public.booking_status, boolean, integer, text, public.payment_provider
) from PUBLIC, anon, authenticated;
grant execute on function public.cancel_booking(
  uuid, public.booking_status, boolean, integer, text, public.payment_provider
) to service_role;

comment on function public.cancel_booking(
  uuid, public.booking_status, boolean, integer, text, public.payment_provider
) is
  'Cancels a booking and optionally records one refund_pending ledger row for a succeeded deposit. Does not send money.';
