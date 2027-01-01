-- Add public playground and festival-guide page views and bounded anonymous play signals.
-- Existing rows/roles/retention are unchanged; apply before publishing the branch.
alter table public.analytics_hits drop constraint analytics_hits_path_check;
alter table public.analytics_hits add constraint analytics_hits_path_check check (
  path in ('/', '/korea', '/taiwan', '/france', '/hongkong', '/thailand', '/philippines', '/usa', '/japan', '/vietnam', '/germany', '/uk', '/singapore', '/regions', '/dart', '/church', '/shop', '/community', '/festivals',
    '/play', '/play/birthday-festivals', '/play/weekend-pick', '/play/country-quiz', '/play/bible-quiz', '/play/today-in-history', '/play/trip-finder')
);
alter table public.analytics_hits drop constraint analytics_hits_filter_key_check;
alter table public.analytics_hits add constraint analytics_hits_filter_key_check check (filter_key in ('when', 'category', 'tag', 'theme', 'sort', 'view', 'play'));
alter table public.analytics_hits add constraint analytics_hits_play_signal_check check (
  filter_key is distinct from 'play' or (
    path in ('/play/birthday-festivals', '/play/weekend-pick', '/play/country-quiz', '/play/bible-quiz', '/play/today-in-history', '/play/trip-finder')
    and filter_value in (
      substring(path from 7) || '-start', substring(path from 7) || '-share',
      substring(path from 7) || '-festival', substring(path from 7) || '-church', substring(path from 7) || '-map-game'
    )
  ) or (path = '/play/trip-finder' and filter_value in ('trip-finder-complete','trip-finder-directions'))
);
