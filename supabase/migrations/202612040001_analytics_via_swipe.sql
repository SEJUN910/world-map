-- "포스터 넘겨보기" (.omc/plans/poster-swipe.md): an event opened from the deck is an
-- event_view with via 'swipe'; the admin summary already reports sessions per via.
alter table public.analytics_hits drop constraint analytics_hits_via_check;
alter table public.analytics_hits add constraint analytics_hits_via_check check (via in ('suggestion', 'now', 'popular', 'swipe'));
