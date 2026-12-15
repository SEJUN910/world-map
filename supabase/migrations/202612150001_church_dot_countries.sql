-- LukeMap Church: churches of more countries, shown only as dots on the /church globe
-- (scripts/church-osm-lib.mjs `dots` countries; src/lib/churches.ts CHURCH_DOT_COUNTRIES).
-- Only the churches table widens; member requests (church_requests) stay Korea, Taiwan and France.
alter table public.churches drop constraint churches_country_code_check;
alter table public.churches add constraint churches_country_code_check
  check (country_code in ('kr', 'tw', 'fr', 'jp', 'ph', 'nl', 'ch', 'gb'));
