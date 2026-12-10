-- Listing photos.
-- Gallery is jsonb [{url, alt}] so each photo keeps its own alt text.
-- A parallel text[] of URLs would drift from a separate alt array.
-- Run this file after 20261210183100_booking_integrity_and_ledger.sql, in filename order.
-- It only fills photos on rows that are still simulated and still have no cover or vendor image.

alter table public.venues
  add column cover_image_url text,
  add column cover_image_alt text,
  add column gallery jsonb not null default '[]'::jsonb;

-- A check constraint cannot contain a subquery, so the per-item shape lives in a function.
create function public.venue_gallery_is_valid(gallery jsonb)
returns boolean
language sql
immutable
set search_path = ''
as $$
  select jsonb_typeof(gallery) = 'array'
    and not exists (
      select 1
      from jsonb_array_elements(gallery) as item
      where jsonb_typeof(item) is distinct from 'object'
        or jsonb_typeof(item -> 'url') is distinct from 'string'
        or jsonb_typeof(item -> 'alt') is distinct from 'string'
        or char_length(item ->> 'url') not between 1 and 500
        or char_length(item ->> 'alt') not between 1 and 300
    );
$$;

revoke all on function public.venue_gallery_is_valid(jsonb) from public, anon, authenticated;
grant execute on function public.venue_gallery_is_valid(jsonb) to service_role;

alter table public.venues
  add constraint venues_cover_image_url_length
    check (cover_image_url is null or char_length(cover_image_url) between 1 and 500),
  add constraint venues_cover_image_alt_length
    check (cover_image_alt is null or char_length(cover_image_alt) between 1 and 300),
  add constraint venues_gallery_items
    check (public.venue_gallery_is_valid(gallery));

alter table public.vendors
  add column image_url text,
  add column image_alt text;

alter table public.vendors
  add constraint vendors_image_url_length
    check (image_url is null or char_length(image_url) between 1 and 500),
  add constraint vendors_image_alt_length
    check (image_alt is null or char_length(image_alt) between 1 and 300);

-- Public read follows the existing column grants. Phones and wholesale costs stay hidden.
grant select (cover_image_url, cover_image_alt, gallery)
  on public.venues to anon, authenticated;
grant select (image_url, image_alt)
  on public.vendors to anon, authenticated;

update public.venues
set
  cover_image_url = '/images/sample/karen-rose-garden-cover.webp',
  cover_image_alt = 'Rose beds in bloom beside a green lawn, with trees behind the garden',
  gallery = '[{"url":"/images/sample/karen-rose-garden-1.webp","alt":"A rose-covered arch standing over a garden lawn"},{"url":"/images/sample/karen-rose-garden-2.webp","alt":"Coral and pink roses in a sunny garden bed"},{"url":"/images/sample/karen-rose-garden-3.webp","alt":"Pale pink roses growing on a brick garden wall"}]'::jsonb
where slug = 'karen-rose-garden'
  and is_simulated
  and cover_image_url is null;

update public.venues
set
  cover_image_url = '/images/sample/kiambu-road-lawn-cover.webp',
  cover_image_alt = 'A wide lawn with paths and trees, and people sitting out in the sun',
  gallery = '[{"url":"/images/sample/kiambu-road-lawn-1.webp","alt":"An open lawn in a leafy garden under a bright sky"},{"url":"/images/sample/kiambu-road-lawn-2.webp","alt":"Two white chairs set on a green lawn beside trees"}]'::jsonb
where slug = 'kiambu-road-lawn'
  and is_simulated
  and cover_image_url is null;

update public.venues
set
  cover_image_url = '/images/sample/runda-backyard-cover.webp',
  cover_image_alt = 'Wildflowers in a private garden, with a house and warm windows behind',
  gallery = '[{"url":"/images/sample/runda-backyard-1.webp","alt":"Daylilies growing in front of a wooden garden fence"},{"url":"/images/sample/runda-backyard-2.webp","alt":"A long wooden table and stools on a shaded patio"},{"url":"/images/sample/runda-backyard-3.webp","alt":"A teapot and mug on a wooden table overlooking a green garden"}]'::jsonb
where slug = 'runda-backyard'
  and is_simulated
  and cover_image_url is null;

update public.venues
set
  cover_image_url = '/images/sample/syokimau-courtyard-cover.webp',
  cover_image_alt = 'A brick courtyard with a metal table and chairs among leafy plants',
  gallery = '[{"url":"/images/sample/syokimau-courtyard-1.webp","alt":"A brick path through a flower garden leading to a white arch"},{"url":"/images/sample/syokimau-courtyard-2.webp","alt":"A pale pink rose in bloom, with buds beside it"}]'::jsonb
where slug = 'syokimau-courtyard'
  and is_simulated
  and cover_image_url is null;

update public.venues
set
  cover_image_url = '/images/sample/lavington-jacaranda-garden-cover.webp',
  cover_image_alt = 'Jacaranda branches covered in purple blossom against a clear sky',
  gallery = '[{"url":"/images/sample/lavington-jacaranda-garden-1.webp","alt":"A dense bed of purple flowers in a garden"},{"url":"/images/sample/lavington-jacaranda-garden-2.webp","alt":"A butterfly on purple flowers in a garden bed"}]'::jsonb
where slug = 'lavington-jacaranda-garden'
  and is_simulated
  and cover_image_url is null;

update public.venues
set
  cover_image_url = '/images/sample/ngong-hills-view-lawn-cover.webp',
  cover_image_alt = 'Golden grassland and rounded hills under a late-day sky',
  gallery = '[{"url":"/images/sample/ngong-hills-view-lawn-1.webp","alt":"People sharing a meal outdoors, with hills on the horizon"},{"url":"/images/sample/ngong-hills-view-lawn-2.webp","alt":"Fallen leaves scattered across a green lawn"}]'::jsonb
where slug = 'ngong-hills-view-lawn'
  and is_simulated
  and cover_image_url is null;

update public.vendors
set
  image_url = '/images/sample/mtaani-sound.webp',
  image_alt = 'A DJ at a microphone and mixer, with stage light through the haze'
where id = '00000000-0000-4000-8000-000000000001'
  and name = 'Mtaani Sound Co.'
  and is_simulated
  and image_url is null;

update public.vendors
set
  image_url = '/images/sample/savannah-pa-dj.webp',
  image_alt = 'A hand on a DJ deck, with the jog wheels lit'
where id = '00000000-0000-4000-8000-000000000002'
  and name = 'Savannah PA and DJ'
  and is_simulated
  and image_url is null;

update public.vendors
set
  image_url = '/images/sample/choma-masters.webp',
  image_alt = 'Grilled meat on a charcoal grill'
where id = '00000000-0000-4000-8000-000000000003'
  and name = 'Choma Masters Catering'
  and is_simulated
  and image_url is null;

update public.vendors
set
  image_url = '/images/sample/jiko-fresh.webp',
  image_alt = 'Vegetable and meat skewers cooking over a small grill'
where id = '00000000-0000-4000-8000-000000000004'
  and name = 'Jiko Fresh Catering'
  and is_simulated
  and image_url is null;

update public.vendors
set
  image_url = '/images/sample/kuvuma-lens.webp',
  image_alt = 'A photographer holding a camera up to take a picture outdoors'
where id = '00000000-0000-4000-8000-000000000005'
  and name = 'Kuvuma Lens Photography'
  and is_simulated
  and image_url is null;
