-- "Did you mean" for Korean: compare decomposed jamo (NFD), not whole syllables.
-- One wrong jamo changes a whole syllable, so on live data syllable trigrams
-- scored a one-letter typo at 0.25 ('불꼿축제' vs '…불꽃축제'); jamo trigrams
-- score it 0.60. Jamo are also looser, so the bar rises from 0.4 to 0.58, which
-- on live data kept 불꼿축제→불꽃축제, 호두까끼인형→호두까기인형, 크리스머스→크리스마스
-- and dropped weak matches such as 빛축제→불꽃축제 (0.56) or 부산불꽃→부산브릿지마라톤 (0.50).
create or replace function public.search_suggestion(p_country text, p_query text, p_today date)
returns text language sql stable security definer set search_path = '' as $$
  with q as (select lower(btrim(left(coalesce(p_query, ''), 100))) as text),
  terms as (
    select distinct t.term from public.suggestion_candidates(p_country, p_today) e
      cross join lateral (values (e.title), (e.region), (e.venue)) as t(term)
    where char_length(btrim(t.term)) between 2 and 60
  ),
  scored as (
    select terms.term,
      extensions.word_similarity(normalize(q.text, NFD), normalize(lower(terms.term), NFD)) as ws,
      extensions.similarity(normalize(q.text, NFD), normalize(lower(terms.term), NFD)) as s
    from terms, q
    where char_length(q.text) >= 2 and lower(terms.term) <> q.text
  )
  select term from scored where ws >= 0.58 order by ws desc, s desc, char_length(term), term limit 1
$$;
revoke all on function public.search_suggestion(text, text, date) from public;
grant execute on function public.search_suggestion(text, text, date) to anon, authenticated;
