-- "지도 다트 던지기" (.omc/plans/map-dart.md): the game page /dart is a tracked path, and an
-- event opened from a dart's results is an event_view with via 'dart'.
alter table public.analytics_hits drop constraint analytics_hits_path_check;
alter table public.analytics_hits add constraint analytics_hits_path_check check (path in ('/', '/korea', '/taiwan', '/france', '/regions', '/dart'));
alter table public.analytics_hits drop constraint analytics_hits_via_check;
alter table public.analytics_hits add constraint analytics_hits_via_check check (via in ('suggestion', 'now', 'popular', 'swipe', 'dart'));
