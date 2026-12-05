-- A venue date is "held" once a deposit is paid.
-- Only one booking my hold a given venue on a given date.

create unique index bookings_one_hold_per_venue_date
    on public.bookings (venue_id, event_date)
    where status in ('deposit_paid', 'confirmed');