-- LukeMap Church: the 시·군·구 a Korean church lies in ("부천시 소사구", "종로구"), from the
-- OpenStreetMap admin boundaries (admin_level 6, and 7 for the 일반구 inside some cities).
-- Set by the weekly import (scripts/church-osm-lib.mjs) like region; used to build the looked-up
-- address (geo_address: "경기도 부천시 소사구 부일로763번길 43"). Null outside Korea.
alter table public.churches add column district text check (char_length(district) <= 60);
