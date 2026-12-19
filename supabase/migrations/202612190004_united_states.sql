-- The United States: the country 'us'. Major festivals only for now
-- (data/major-festivals/us.json); no nationwide open events feed, so no new source branch.
-- Bounds cover the lower 48 states (Alaska and Hawaii are left out); each festival keeps its own
-- time zone, one of the five mainland zones.
alter table public.events drop constraint events_country_code_check;
alter table public.events add constraint events_country_code_check check (country_code in ('kr', 'tw', 'fr', 'hk', 'th', 'ph', 'us'));

alter table public.events drop constraint events_country_location_check;
alter table public.events add constraint events_country_location_check check (
  (country_code = 'kr' and latitude between 33 and 39 and longitude between 124 and 132 and timezone = 'Asia/Seoul')
  or (country_code = 'tw' and latitude between 21.8 and 26.5 and longitude between 118 and 123 and timezone = 'Asia/Taipei')
  or (country_code = 'fr' and latitude between 41.3 and 51.2 and longitude between -5.5 and 9.8 and timezone = 'Europe/Paris')
  or (country_code = 'hk' and latitude between 22.1 and 22.6 and longitude between 113.8 and 114.5 and timezone = 'Asia/Hong_Kong')
  or (country_code = 'th' and latitude between 5.6 and 20.5 and longitude between 97.3 and 105.7 and timezone = 'Asia/Bangkok')
  or (country_code = 'ph' and latitude between 4.5 and 21.2 and longitude between 116.9 and 126.7 and timezone = 'Asia/Manila')
  or (country_code = 'us' and latitude between 24.4 and 49.5 and longitude between -125 and -66.9
    and timezone in ('America/New_York', 'America/Chicago', 'America/Denver', 'America/Phoenix', 'America/Los_Angeles'))
);

alter table public.analytics_hits drop constraint analytics_hits_country_code_check;
alter table public.analytics_hits add constraint analytics_hits_country_code_check check (country_code in ('kr', 'tw', 'fr', 'hk', 'th', 'ph', 'us'));
alter table public.analytics_hits drop constraint analytics_hits_path_check;
alter table public.analytics_hits add constraint analytics_hits_path_check check (
  path in ('/', '/korea', '/taiwan', '/france', '/hongkong', '/thailand', '/philippines', '/usa', '/regions', '/dart', '/church')
);

-- Every branch is copied from 202612190002 (philippines); only 'us' joins the major_festival countries.
alter table public.events drop constraint events_source_owner_check;
alter table public.events add constraint events_source_owner_check check (
  (author_id is not null and source_name is null and source_id is null
    and source_url is null and source_provider is null
    and source_reference_date is null and source_synced_at is null
    and source_image_url is null and source_image_license is null)
  or
  (author_id is null and source_name is not null and source_name = 'national_cultural_festivals'
    and source_id is not null and source_id ~ '^[a-f0-9]{64}$'
    and source_url is not null and source_url = 'https://www.data.go.kr/data/15013104/standard.do'
    and source_provider is not null and char_length(source_provider) between 1 and 100
    and source_synced_at is not null and source_image_url is null and source_image_license is null)
  or
  (author_id is null and source_name is not null and source_name = 'tourapi'
    and source_id is not null and source_id ~ '^[0-9]{1,20}$'
    and source_url is not null and source_url = 'https://www.data.go.kr/tcs/dss/selectApiDataDetailView.do?publicDataPk=15101578'
    and source_provider is not null and source_provider = '한국관광공사' and source_synced_at is not null
    and source_image_url is not null and source_image_url ~ '^https://tong[.]visitkorea[.]or[.]kr/[^[:space:]]+$'
    and char_length(source_image_url) <= 2000
    and source_image_license is not null and source_image_license in ('Type1', 'Type3'))
  or
  (author_id is null and source_name = 'taiwan_tourism' and country_code = 'tw'
    and source_id is not null and source_id ~ '^Event_[A-Za-z0-9_]{1,80}$'
    and source_url = 'https://data.gov.tw/en/datasets/7778'
    and source_provider = 'Taiwan Tourism Administration'
    and source_synced_at is not null
    and source_image_url is not null
    and (source_image_url ~ '^https://([a-z0-9-]+[.])+(gov[.]tw|taiwan[.]net[.]tw)/[^[:space:]]+$'
      or source_image_url ~ '^https://(kinmen[.]travel|hualien[.]travel|newtaipei[.]travel|www[.]twtainan[.]net|www[.]ali-nsa[.]net)/[^[:space:]]+$'
      or source_image_url ~ '^/assets/posters/Event_[A-Za-z0-9_]{1,80}[.]jpg$')
    and char_length(source_image_url) <= 2000
    and source_image_license = 'OGDL-1.0')
  or
  (author_id is null and source_name = 'paris_qfap' and country_code = 'fr'
    and source_id is not null and source_id ~ '^[0-9]{1,20}$'
    and source_url = 'https://opendata.paris.fr/explore/dataset/que-faire-a-paris-/'
    and source_provider = 'Ville de Paris'
    and source_synced_at is not null
    and source_image_url is not null
    and source_image_url ~ '^https://cdn[.]paris[.]fr/[^[:space:]]+$'
    and char_length(source_image_url) <= 2000
    and source_image_license = 'ODbL')
  or
  (author_id is null and source_name = 'kcisa_culture' and country_code = 'kr'
    and source_id is not null and source_id ~ '^[0-9]{1,20}$'
    and source_url = 'https://www.data.go.kr/data/15138937/openapi.do'
    and source_provider = '한국문화정보원'
    and source_synced_at is not null
    and source_image_url is not null
    and source_image_url ~ '^https://www[.]culture[.]go[.]kr/[^[:space:]]+$'
    and char_length(source_image_url) <= 2000
    and source_image_license = 'NO_RESTRICTION')
  or
  -- "is not null" spelled out: a check whose result is NULL passes.
  (author_id is null and source_name = 'major_festival'
    and country_code in ('kr', 'tw', 'fr', 'hk', 'th', 'ph', 'us')
    and source_id is not null and major_festival is not null and major_festival = source_id
    and source_url is not null and source_url ~ '^https://[^[:space:]]+$' and char_length(source_url) <= 1000
    and source_provider = 'LukeMap'
    and source_reference_date is null and source_synced_at is not null
    and ((source_image_url is null and source_image_license is null and source_image_credit is null)
      or (source_image_url is not null and source_image_license is not null
        and source_image_url ~ '^https://upload[.]wikimedia[.]org/wikipedia/commons/[^[:space:]]+$'
        and char_length(source_image_url) <= 2000
        and char_length(source_image_license) between 1 and 60)))
  or
  -- Hong Kong LCSD cultural programmes (DATA.GOV.HK); the feed carries no images.
  (author_id is null and source_name = 'hk_lcsd' and country_code = 'hk'
    and source_id is not null and source_id ~ '^[0-9]{1,20}$'
    and source_url is not null and source_url = 'https://data.gov.hk/en-data/dataset/hk-lcsd-event-event-cultural'
    and source_provider is not null and source_provider = 'Leisure and Cultural Services Department'
    and source_synced_at is not null
    and source_image_url is null and source_image_license is null and source_image_credit is null)
);
