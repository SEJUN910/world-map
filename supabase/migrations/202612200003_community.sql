-- 루크 커뮤니티 (docs/WORK_LOG.md 2026-12-20): the shop's picks move from data/shop/*.json into
-- shop_items, so the admin can add and edit them; each has a category, tags, an optional church
-- season and a "recommended" flag. Stored Coupang results (shop_products) are now keyed by the
-- item's id alone. Every community page counts as "/community" in analytics.
create table public.shop_items (
  id text primary key check (id ~ '^[a-z0-9-]{1,60}$'),
  name text not null check (char_length(name) between 1 and 80),
  note text not null default '' check (char_length(note) <= 300),
  keyword text not null check (char_length(keyword) between 2 and 100),
  category text not null check (category in ('church', 'class', 'craft', 'stationery', 'book', 'gift', 'event', 'life')),
  tags text[] not null default '{}' check (cardinality(tags) <= 8),
  season text check (season is null or season in ('new-year', 'lent-easter', 'family', 'summer', 'autumn', 'thanksgiving', 'advent-christmas')),
  featured boolean not null default false,
  status text not null default 'published' check (status in ('published', 'hidden')),
  coupang_link text check (coupang_link is null or coupang_link ~ '^https://link\.coupang\.com/'),
  sort integer not null default 0,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);
alter table public.shop_items enable row level security;
create policy shop_items_read on public.shop_items for select to anon, authenticated using (status = 'published' or public.is_admin());
create policy shop_items_admin_insert on public.shop_items for insert to authenticated with check (public.is_admin());
create policy shop_items_admin_update on public.shop_items for update to authenticated using (public.is_admin()) with check (public.is_admin());
create policy shop_items_admin_delete on public.shop_items for delete to authenticated using (public.is_admin());
grant select on public.shop_items to anon, authenticated;
grant insert, update, delete on public.shop_items to authenticated;
-- Supabase's default privileges give anon every right on new tables; RLS already blocks writes, but take them away too.
revoke insert, update, delete, truncate, references, trigger on public.shop_items from anon;

-- The 42 church-season picks from data/shop/church-seasons.json.
insert into public.shop_items (id, name, note, keyword, category, tags, season, featured, sort) values
  ('advent-candles', '대림절 초 세트', '주일마다 하나씩 켜는 보라·분홍 초 네 개와 성탄 초.', '대림절 초 세트', 'church', array['성탄', '대림절']::text[], 'advent-christmas', true, 0),
  ('advent-wreath', '대림절 화환 받침', '초 네 개를 꽂는 원형 화환. 강단이나 교실 탁자에 두기 좋아요.', '대림절 화환', 'church', array['성탄', '대림절']::text[], 'advent-christmas', true, 1),
  ('nativity-set', '성탄 구유 세트', '아기 예수와 목자, 동방박사 인형으로 성탄 이야기를 보여 줘요.', '성탄 구유 세트', 'event', array['성탄', '대림절']::text[], 'advent-christmas', true, 2),
  ('advent-calendar', '성경 대림절 달력', '12월 하루에 한 말씀씩 여는 달력. 교회 학교 가정 선물로 좋아요.', '성경 어드벤트 캘린더', 'gift', array['성탄', '대림절']::text[], 'advent-christmas', true, 3),
  ('christmas-gift-kids', '교회 학교 성탄 선물', '여러 명에게 나눠 주기 좋은 작은 성탄 선물 묶음.', '어린이 성탄 선물 단체', 'gift', array['성탄', '대림절', '단체선물']::text[], 'advent-christmas', true, 4),
  ('christmas-craft', '성탄 만들기 재료', '별, 천사, 트리 모양 만들기 키트로 성탄 공과 시간을.', '크리스마스 만들기 키트 어린이', 'craft', array['성탄', '대림절', '만들기']::text[], 'advent-christmas', true, 5),
  ('bible-reading-plan', '성경 통독표·노트', '1년 통독 체크표가 있는 노트로 새해 결심을 시작해요.', '성경 통독 노트', 'stationery', array['신년']::text[], 'new-year', true, 6),
  ('bible-highlighters', '성경 형광펜', '성경 종이에 번지지 않는 형광펜과 펜 세트.', '성경 형광펜', 'stationery', array['신년']::text[], 'new-year', false, 7),
  ('devotional-diary', '큐티 다이어리', '매일 말씀 묵상을 적는 다이어리.', '큐티 다이어리', 'stationery', array['신년']::text[], 'new-year', false, 8),
  ('name-tags', '교회 학교 이름표', '새 반 첫 주에 쓰는 목걸이 이름표.', '어린이 목걸이 이름표', 'class', array['신년', '유치부']::text[], 'new-year', false, 9),
  ('attendance-stickers', '출석 스티커·칭찬 스티커', '출석판과 칭찬 도장판에 붙이는 스티커.', '출석 스티커 교회', 'class', array['신년']::text[], 'new-year', false, 10),
  ('verse-cards', '말씀 카드', '새해 말씀을 뽑아 나누는 카드.', '말씀 카드', 'stationery', array['신년']::text[], 'new-year', false, 11),
  ('lent-devotional', '사순절 묵상집', '40일 동안 하루 한 편씩 읽는 묵상집.', '사순절 묵상집', 'book', array['부활절', '사순절']::text[], 'lent-easter', true, 12),
  ('easter-eggs', '부활절 달걀 꾸미기 키트', '달걀 염색과 스티커로 부활절 달걀을 꾸며요.', '부활절 달걀 꾸미기', 'craft', array['부활절', '사순절', '만들기']::text[], 'lent-easter', false, 13),
  ('resurrection-eggs', '부활 이야기 달걀', '달걀 12개에 담긴 물건으로 고난과 부활 이야기를 들려줘요.', '부활 이야기 달걀', 'class', array['부활절', '사순절']::text[], 'lent-easter', false, 14),
  ('palm-branches', '종려나무 가지', '종려주일 행진에 쓰는 가지.', '종려주일 가지', 'church', array['부활절', '사순절']::text[], 'lent-easter', false, 15),
  ('easter-cards', '부활절 카드', '부활절 인사를 전하는 카드 묶음.', '부활절 카드', 'stationery', array['부활절', '사순절']::text[], 'lent-easter', false, 16),
  ('cross-craft', '십자가 만들기 재료', '고난주간 공과에 쓰는 십자가 만들기 키트.', '십자가 만들기 어린이', 'craft', array['부활절', '사순절', '만들기']::text[], 'lent-easter', false, 17),
  ('carnations', '카네이션', '어버이주일에 달아 드리는 카네이션.', '카네이션 코사지', 'gift', array['어린이주일', '어버이주일']::text[], 'family', true, 18),
  ('family-devotional', '가정 예배 책', '아이와 함께 읽는 짧은 가정 예배 책.', '가정예배 책', 'book', array['어린이주일', '어버이주일']::text[], 'family', false, 19),
  ('kids-bible', '어린이 그림 성경', '어린이주일 선물로 좋은 그림 성경.', '어린이 그림 성경', 'book', array['어린이주일', '어버이주일', '유치부']::text[], 'family', false, 20),
  ('thank-you-cards', '감사 카드', '부모님과 선생님께 쓰는 감사 카드.', '감사 카드', 'stationery', array['어린이주일', '어버이주일']::text[], 'family', false, 21),
  ('balloons', '행사 풍선', '어린이주일 예배실과 교실 꾸미기.', '풍선 장식 세트', 'event', array['어린이주일', '어버이주일']::text[], 'family', false, 22),
  ('kids-gift-bulk', '어린이 단체 선물', '어린이주일에 나눠 줄 작은 선물 묶음.', '어린이 단체 선물', 'gift', array['어린이주일', '어버이주일', '단체선물']::text[], 'family', false, 23),
  ('vbs-tshirts', '단체 티셔츠', '여름성경학교와 수련회 단체복.', '단체 티셔츠', 'event', array['여름성경학교', '수련회']::text[], 'summer', true, 24),
  ('craft-supplies', '공작 재료 세트', '색종이, 펠트, 모루 같은 공과 재료 모음.', '어린이 만들기 재료 세트', 'craft', array['여름성경학교', '수련회', '만들기']::text[], 'summer', false, 25),
  ('water-bottles', '물병·텀블러', '수련회 이름 스티커를 붙여 나눠 주기 좋아요.', '어린이 물병 단체', 'gift', array['여름성경학교', '수련회']::text[], 'summer', false, 26),
  ('camp-games', '레크리에이션 게임 용품', '공, 콘, 줄다리기 줄 같은 레크리에이션 용품.', '레크리에이션 용품', 'event', array['여름성경학교', '수련회']::text[], 'summer', false, 27),
  ('first-aid', '구급 상자', '수련회와 단기선교에 꼭 챙기는 구급 상자.', '구급상자', 'life', array['여름성경학교', '수련회']::text[], 'summer', false, 28),
  ('sunscreen-hats', '모자·쿨토시', '야외 활동에 쓰는 모자와 쿨토시.', '쿨토시 모자', 'life', array['여름성경학교', '수련회']::text[], 'summer', false, 29),
  ('reformation-books', '종교개혁 어린이 책', '루터와 종교개혁 이야기를 쉽게 담은 책.', '종교개혁 어린이 책', 'book', array['새학기', '종교개혁']::text[], 'autumn', true, 30),
  ('bible-cover', '성경 커버', '새 학기에 쓰는 지퍼 성경 커버.', '성경 커버', 'stationery', array['새학기', '종교개혁']::text[], 'autumn', false, 31),
  ('bible-tabs', '성경 인덱스 탭', '성경 66권을 빨리 찾는 인덱스 탭.', '성경 인덱스', 'stationery', array['새학기', '종교개혁']::text[], 'autumn', false, 32),
  ('whiteboard', '공과용 화이트보드', '교실 공과 시간에 쓰는 이동식 화이트보드.', '이동식 화이트보드', 'class', array['새학기', '종교개혁']::text[], 'autumn', false, 33),
  ('coloring-pages', '성경 색칠북', '유치부 공과 뒤에 쓰기 좋은 색칠북.', '성경 색칠공부', 'class', array['새학기', '종교개혁', '유치부']::text[], 'autumn', false, 34),
  ('puppets', '성경 인형극 인형', '성경 이야기 인형극에 쓰는 손인형.', '손인형 인형극', 'class', array['새학기', '종교개혁', '유치부']::text[], 'autumn', false, 35),
  ('harvest-decor', '추수감사절 장식', '호박, 곡식, 낙엽 장식으로 강단을 꾸며요.', '추수감사절 장식', 'event', array['추수감사절']::text[], 'thanksgiving', true, 36),
  ('thankful-tree', '감사 나무 만들기', '감사 제목을 잎사귀에 적어 붙이는 키트.', '감사나무 만들기', 'craft', array['추수감사절', '만들기']::text[], 'thanksgiving', false, 37),
  ('fruit-basket', '과일 바구니', '감사 헌물과 나눔용 바구니.', '과일 바구니', 'life', array['추수감사절']::text[], 'thanksgiving', false, 38),
  ('gratitude-journal', '감사 일기', '하루 감사 세 가지를 적는 일기.', '감사일기', 'stationery', array['추수감사절']::text[], 'thanksgiving', false, 39),
  ('thanksgiving-cards', '감사 카드 세트', '교우와 이웃에게 전하는 감사 카드.', '추수감사 카드', 'stationery', array['추수감사절']::text[], 'thanksgiving', false, 40),
  ('table-runner', '강단 테이블보', '절기 색에 맞춘 테이블보.', '강대상 테이블보', 'church', array['추수감사절']::text[], 'thanksgiving', false, 41)
;

-- shop_products rows were keyed "church-seasons/<item>"; now the item id alone.
alter table public.shop_products drop constraint shop_products_item_key_check;
update public.shop_products set item_key = split_part(item_key, '/', 2) where item_key like 'church-seasons/%';
delete from public.shop_products where item_key like '%/%';
alter table public.shop_products add constraint shop_products_item_key_check check (item_key ~ '^[a-z0-9-]{1,60}$');

alter table public.analytics_hits drop constraint analytics_hits_path_check;
alter table public.analytics_hits add constraint analytics_hits_path_check check (
  path in ('/', '/korea', '/taiwan', '/france', '/hongkong', '/thailand', '/philippines', '/usa', '/japan', '/vietnam', '/germany', '/uk', '/singapore', '/regions', '/dart', '/church', '/shop', '/community')
);
