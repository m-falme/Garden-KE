-- Adds the expired booking status. Apply this file on its own and let it
-- commit before 20261210183100_booking_integrity_and_ledger.sql. Postgres
-- cannot use a new enum value in the same transaction that adds it.
--
-- expired means a quote hold lapsed before the deposit was paid. The date
-- is free. The guest can send a new request.

alter type public.booking_status add value if not exists 'expired';
