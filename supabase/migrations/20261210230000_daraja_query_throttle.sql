-- One Daraja STK Query per pending deposit per interval.
-- The booking page, its status poll, and the daily cron all call
-- claim_daraja_query before they ask Safaricom, so page views cannot
-- hammer Daraja. The claim is an atomic update: two callers cannot both
-- win it inside the interval.

alter table public.payments
  add column if not exists daraja_queried_at timestamptz;

comment on column public.payments.daraja_queried_at is
  'When this pending M-Pesa deposit was last sent to Daraja STK Query. Null until the first query. Same access as the rest of the ledger: service role only.';

create or replace function public.claim_daraja_query(
  p_payment_id uuid,
  p_min_interval_seconds integer
)
returns boolean
language plpgsql
security definer
set search_path = ''
as $$
declare
  v_id uuid;
begin
  if p_payment_id is null then
    raise exception 'invalid payment';
  end if;
  if p_min_interval_seconds is null
    or p_min_interval_seconds < 1
    or p_min_interval_seconds > 3600
  then
    raise exception 'invalid query interval';
  end if;

  update public.payments
  set daraja_queried_at = clock_timestamp()
  where id = p_payment_id
    and provider = 'mpesa_daraja'::public.payment_provider
    and kind = 'deposit'::public.payment_kind
    and status = 'pending'::public.payment_status
    and provider_reference ~ '^[A-Za-z0-9_-]{10,80}$'
    and left(provider_reference, 4) <> 'SIM-'
    and left(provider_reference, 8) <> 'pushing:'
    and left(provider_reference, 6) <> 'claim:'
    and (
      daraja_queried_at is null
      or daraja_queried_at <= clock_timestamp()
        - make_interval(secs => p_min_interval_seconds)
    )
  returning id into v_id;

  return v_id is not null;
end;
$$;

revoke all on function public.claim_daraja_query(uuid, integer) from PUBLIC, anon, authenticated;
grant execute on function public.claim_daraja_query(uuid, integer) to service_role;

comment on function public.claim_daraja_query(uuid, integer) is
  'Atomically claims one Daraja STK Query for a pending deposit. Service role only. True when the caller may query Safaricom.';
