# Church history files (LukeMap Church)

One file per country: `content/church-history/<iso>.json`, where `<iso>` is the lowercase ISO 3166-1
alpha-2 code (`kr`, `us`, `gb`, …). All three languages are in the one file, so the year, tags,
photo and sources of an event are shared and cannot drift apart. The site's list of countries,
their continents and page addresses is `content/church-history/countries.json`.
`node scripts/church-history-check.mjs` checks every file (run it after any change);
`node scripts/church-history-images.mjs <iso>` fills in the photo credits from Wikimedia Commons.

## Shape

```jsonc
{
  "country": "us",
  "status": "published",            // "draft" hides the country
  "updated": "2026-12-08",          // the day the file was last researched
  "firstYear": 1607,                // first lasting Protestant presence (null if none)
  "title":    { "ko": "미국 개신교 역사", "en": "Protestant history of the United States", "zh-TW": "美國基督新教歷史" },
  "summary":  { "ko": "…", "en": "…", "zh-TW": "…" },             // one sentence, for cards
  "overview": { "ko": ["…", "…"], "en": ["…", "…"], "zh-TW": ["…", "…"] },  // 2–3 paragraphs
  "events": [
    {
      "id": "great-awakening",      // optional permanent slug, unique per country across all languages
      "year": "1734–1743",          // as shown: "1885", "1903–1907"
      "from": 1734, "to": 1743,     // numbers for sorting and filters; "to" only for a range
      "tags": ["revival"],          // 1–3 from the tag list below
      "title": { "ko": "…", "en": "…", "zh-TW": "…" },
      "text":  { "ko": "…", "en": "…", "zh-TW": "…" },   // 1–3 sentences
      "sources": [3, 4],            // ids from "sources"; at least one
      "image": {                    // optional, Wikimedia Commons only
        "file": "File:Jonathan Edwards engraving.jpg",
        "alt": { "ko": "…", "en": "…", "zh-TW": "…" }
        // author, license, url, page: filled by scripts/church-history-images.mjs
      }
    }
  ],
  "issues": [                       // today's topics: 2–5
    {
      "asOf": "2024",               // the year the numbers are from
      "tags": ["statistics"],
      "title": { … }, "text": { … }, "sources": [7]
    }
  ],
  "sources": [
    // title/publisher: the page's real title and publisher, as a string (its own language) or
    // translated per language { "ko": …, "en": …, "zh-TW": … }.
    { "id": 1, "title": "…", "publisher": "…", "url": "https://…", "accessed": "2026-12-08" }
  ]
}
```

## Tags

| id | 한국어 | meaning |
|---|---|---|
| `reformation` | 종교개혁 | the Reformation and its spread |
| `mission` | 선교 시작 | first missionaries, a mission's arrival or a church's own missions abroad |
| `bible` | 성경 번역 | Bible translation and printing |
| `founding` | 교회·교단 설립 | the first church, a denomination or a national church body founded |
| `split_union` | 분열·연합 | splits, mergers, councils, ecumenical bodies |
| `revival` | 부흥 | revivals and great growth |
| `persecution` | 박해·순교 | persecution, martyrdom, bans, forced closures |
| `social` | 교육·의료·사회 | schools, hospitals, literacy, social reform |
| `politics` | 정치·법 | church and state, laws, wars, independence |
| `statistics` | 통계 | numbers of believers, churches, missionaries |

## Selected event features

`stories.json` is the publication list for `/church/history/<iso>-<event-id>`.
Choose an event with a stable ID in a published country file. Keep the country
entry as the source of the date, title, timeline account, photo and place.
Write original `lead`, `people`, `context` and `impact` fields in all three
languages. Cite sources from that country's numbered bibliography in `refs`.
Connect at least two other published features in `related` using their slugs.
For a broad location without verified coordinates, `map` is an optional area
search term. Omit it when a geographic link would mislead readers.

Check the source material before adding a feature. Changes require a new build.
Run `npm test`, `npm run test:cf:offline` and then `node scripts/check-history-cache.mjs`
to verify the sitemap, publication boundaries, language links and cached HTML.

## Writing rules

- Keep an event's existing `id` when editing dates or translations. Without an explicit
  slug the page uses the start year and occurrence within that year. Prefer stable slugs
  for new entries. Optional `place` takes a localized `name`, numeric `latitude` and
  `longitude`. Cite the location and identify the building or site the pin represents.
  Only mark public, verifiable places. Do not infer a precise location from a city name.

- Protestant history: Lutheran, Reformed/Presbyterian, Anglican, Methodist, Baptist, Holiness,
  Pentecostal/charismatic, independent evangelical and African-initiated churches. Catholic and
  Orthodox history only as context. Jehovah's Witnesses, Latter-day Saints, the Unification
  Church, Shincheonji, the World Mission Society Church of God, 구원파, the Local Church (召會)
  and the True Jesus Church are not Protestant here: mention them only where history needs it,
  and never count them as Protestant.
- Encyclopedic and neutral: what happened, when, who, with numbers and their year. No praise or
  blame. Where sources disagree, give both ("1883 or later", "137만~200만 명").
- Every event and issue cites at least one source that was actually opened and says it.
  Prefer national church bodies, statistics offices, encyclopedias, universities and
  newspapers; Wikipedia is allowed but not alone for a number.
- Korean: plain written style ("~했다"), as in kr.json. zh-TW: Traditional Chinese, Taiwan usage.
- Photos: 0–4 per country, on events where a fitting Commons file exists (historic photos,
  portraits, church buildings, Bible printings). Only public domain, CC0, CC BY and CC BY-SA;
  never NC, ND or fair use; no photos of living private people.
- Size: 6–15 events and 2–5 issues, depending on how much history the country has; a small
  country can have fewer events.
