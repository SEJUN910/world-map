-- Organizer and price as the importing feed states them, for the event's structured data
-- (Search Console: Event 'organizer' and 'offers' missing). Only imported rows carry them:
-- a visitor's own event keeps both empty, so nobody can publish a price or organizer for it
-- through the API. Existing rows stay empty until their next import.
alter table public.events
  add column organizer text,
  add column price_info text,
  add constraint events_organizer_check check (
    organizer is null or (source_name is not null and char_length(btrim(organizer)) between 1 and 200)
  ),
  add constraint events_price_info_check check (
    price_info is null or (source_name is not null and char_length(btrim(price_info)) between 1 and 500)
  );
