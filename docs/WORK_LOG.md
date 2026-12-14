# Work Log

## 2026-12-14 - LukeMap Church globe: the mouse wheel zooms

- User: "지도확대는 마우스 스크롤 먹게 해주는게 어때?" Before, the wheel was left to the page (only the +/- buttons and two fingers zoomed). Now the wheel zooms the globe.
- One exception so the page is not trapped: while the globe is at its opening size, scrolling down goes to the page, so the page scrolls on past the globe. Once the globe is zoomed in, scrolling down zooms out until it is back at the opening size, then the page scrolls.
- File: `src/components/church-globe.tsx` (wheel handler, comment).
- Verified: type check, build, headless Chrome with real wheel events: wheel up over the globe zooms it in (page stays put); wheel down at the opening size scrolls the page (0 → 300). Not checked: a laptop trackpad (pinch and two-finger scroll) and the phone layout (phones keep the finger gestures).

## 2026-12-14 - LukeMap Church: thin countries filled out (20 countries)

- User: "그래 보강해줘" after "역사는 넣을만큼 다 넣었나?". The 20 countries with 7 or fewer events were each given a second research pass (Sonnet researchers, same brief, new sources only, existing correct events kept).
- Events before → after: Antigua and Barbuda 7→10, Benin 6→10, DR Congo 7→12, Djibouti 4→8, Dominica 7→10, Gabon 7→10, Guinea 7→11, Guinea-Bissau 7→11, Saint Lucia 6→9, Marshall Islands 7→10, Mali 7→11, Mauritania 6→9, Nauru 6→7, Oman 7→10, Palau 4→7, Seychelles 6→10, Senegal 5→11, Chad 7→10, Tuvalu 5→7, Niger 7→11. 2,154 timeline entries now (was 2,085).
- Rule check: no Wikipedia-only numbers remain (Marshall Islands' Bikini device count removed). Wikipedia-only items left are dates only (Nauru's older events, Senegal's 1913 Dakar temple, marked as such). Where sources disagree both versions are given (Palau mission 1906/1929, Seychelles 1830s missionary, Benin reunification 2016/2017, Niger AMEEN 1998/2001, Chad and Gabon). Some new events rest on one source and are worded as that source's claim (Antigua and Seychelles church/tourism pages, Niger's Baptist union, Mauritania's Open Doors). Guinea's firstYear 1918 → 1855 and Seychelles' none → 1859.
- Verified: check script (196/196), 145 unit tests, build, headless Chrome (20 pages in ko/en/zh-TW, no CSP blocks or page errors, globe 196, timeline 2,154). Data only. Notes appended in `.omc/research/church-history-<continent>/<iso>.md`.

## 2026-12-14 - LukeMap Church globe: one colour per continent

- User: "이 지도는 좀 칼라풀하게해줄수 없나?" The countries with a history were all one blue. Now each continent has its own colour (Asia orange, Europe blue, Africa yellow, North and Central America green, South America pink, Oceania purple); the pointer makes the country's colour stronger. Small countries shown as dots use the same colours. The legend under the globe lists the six continents instead of one blue square.
- Files: `src/lib/church-globe.ts` (colour table, `continent` on each globe country), `src/app/church/page.tsx` (passes the continent), `src/components/church-globe.tsx` (paint, legend). Church dots stay dark navy so they still stand out. Colours follow the continent in `countries.json` (for example Timor-Leste is purple, Russia is blue).
- Verified: type check, 145 unit tests, production build, headless Chrome screenshot of the globe (colours and legend show). Pointer colour and phone layout not checked by eye.

## 2026-12-13 - Site check; church pages on phones keep account and language out of the text

- User: "푸시햇어? 웹들어가봐서 오류점검이랑 부족한부분 점검해봐". The live site (world-map-imtc.vercel.app) is not reachable from this session (the user declined adding the host), so the check ran on a local production build of this branch against the real Supabase data: 19 pages × phone (Pixel 7) and desktop (1366×820), plus an event sheet.
- No page errors, no failed app requests, no sideways scrolling. What failed only here: posters and church photos from culture.go.kr, visitkorea and Wikimedia (hosts blocked in this session), `/api/traffic` 503 (no `ANALYTICS_WRITE_KEY` locally), "구글 로그인을 준비 중이에요" (no `GOOGLE_AUTH_ENABLED` locally).
- Event locations: 35 Korean and 15 Taiwanese events lie just outside the coarse country outlines; all are real coastal places (ports, islands), not bad data.
- Fixed: on phones the floating account/language pill covered the text at the bottom of every LukeMap Church page. It now sits at the top right and scrolls with the page (church home and history get room for it above the wordmark; the church country page's wordmark is 17px so it fits beside it). Checked: nothing under the pill on /church, /church/history, /church/korea (both tabs), /church/brazil.

## 2026-12-13 - Home: brand menu on phones, a way to LukeMap Church, flag badges; church globe turns with one finger

- User (phone screenshot of the home page): "헤드보이지? 저거 수정하고 / 첫페이지에서 보면 church가 잇는지도 모르겟어 / church 두손가락으로 돌리는 이유는 머지? / 국가마다 점에 작게 국기라도". Done without an Antigravity plan (`omc` is not installed here; small UX fixes).
- Brand menu: on phones the wordmark sits at the left edge but the menu was centred under it, so its left half went off screen. Up to 700px wide it now opens from the wordmark's left edge, at most the screen width minus 24px.
- Home: a "LukeMap Church · 나라별 교회 역사와 교회 지도" link (bottom-left card on a computer, a row in the phone dock above "행사 올리기"), since the church site was only behind the wordmark menu.
- Church globe: no more cooperative gestures. One finger (or the mouse) turns it, two fingers zoom it; the mouse wheel is left to the page (zoom buttons on a computer). The three help texts are gone from the messages.
- Home globe: below zoom 4 each country is one round flag (`src/lib/flags.ts`, drawn for kr/tw/fr) in a white ring with its event count, at the country's centre; it leads to the country like the outline does. The event dots take over from zoom 4 (on the flight in). Before, Korea and Taiwan merged into one grey cluster in the Yellow Sea. A country whose badge cannot be drawn keeps its dots.
- Verified: 145 unit tests, tsc, build, headless Chrome (Pixel 7: menu at x 16–296, badges, church row; desktop 1366×820: badges, corner card; /church: one-finger drag turns the globe).

## 2026-12-11 - LukeMap Church: Oceania history (14 countries)

- Same process as the earlier batches (brief `.omc/research/church-history-brief.md`, progress `.omc/research/church-history-progress.md`); researchers on Sonnet.
- New: Australia (1788~, 10 events), Fiji (1830~, 12), Micronesia (1852~, 9), Kiribati (1857~, 8), Marshall Islands (1857~, 7), Nauru (1899~, 6), New Zealand (1814~, 9), Papua New Guinea (1872~, 10), Palau (1906~, 4), Solomon Islands (1873~, 10), Tonga (1826~, 10), Tuvalu (1861~, 5), Vanuatu (1848~, 11), Samoa (1830~, 8). 2–5 issues each. 196 countries now have a history.
- Rule check: Wikipedia-only head counts removed (Australia's Johnson school numbers, Nauru's deportation numbers). Where sources disagree (Tonga mission start 1822/1826, Tuvalu 1861/1865, PNG LMS 1872–74, Australia's Hermannsburg date) both are given. Nauru, Palau and Tuvalu rest on few sources; Nauru's and Vanuatu's Wikipedia-only items are dates and names, marked as such. Undated WCC membership figures (Marshall Islands, Kiribati) use asOf 2026. Notes in `.omc/research/church-history-oceania/<iso>.md`.
- Excluded-group scan: Latter-day Saints and Jehovah's Witnesses only as survey categories or "not Protestant"; 召會 hits are 神召會.
- Verified: check script, 145 unit tests, build, headless Chrome (14 pages in ko/en/zh-TW, no CSP blocks or page errors, globe and picker count 196, timeline 2,085 entries). Data only.

## 2026-12-11 - LukeMap Church: Africa history, part 5 (8 countries)

- Same process as the earlier batches (brief `.omc/research/church-history-brief.md`, progress `.omc/research/church-history-progress.md`); researchers on Sonnet.
- New: Chad (1925~, 7 events), Togo (1843~, 9), Tunisia (1877~, 8), Tanzania (1864~, 11), Uganda (1877~, 8), South Africa (1652~, 13), Zambia (1885~, 12), Zimbabwe (1859~, 13). 3–5 issues each. 182 countries now have a history. Africa is complete.
- Rule check: Togo's Wikipedia-only counts (staff interned, 1914 church size) removed. Where sources disagree (Genadendal 1737/1738, Schmidt expulsion 1743/1744, Zambia's Christian-nation declaration date, Lumpa start, 1964 death toll) both are given. Wikipedia-only items left are dates only (South Africa's Groote Kerk, Tanzania's UMCA move, Zimbabwe's ZAOGA founding day and Gukurahundi dates), marked as such in the text. Notes in `.omc/research/church-history-africa/<iso>.md`.
- Excluded-group scan: 召會 hits are 神召會 (Assemblies of God).
- Verified: check script, 145 unit tests, build, headless Chrome (8 pages in ko/en/zh-TW, no CSP blocks or page errors, globe and picker count 182, timeline 1,966 entries). Data only.

## 2026-12-11 - LukeMap Church: Africa history, part 4 (11 countries)

- Same process as the earlier batches (brief `.omc/research/church-history-brief.md`, progress `.omc/research/church-history-progress.md`); researchers on Sonnet.
- New: Namibia (1842~, 11 events), Niger (1924~, 7), Rwanda (1907~, 9), Seychelles (no first year, 6), Sudan (1899~, 12), Sierra Leone (1792~, 10; 1 photo credited), Senegal (1863~, 5), Somalia (1896~, 12), South Sudan (1902~, 13), São Tomé and Príncipe (1930~, 9), Eswatini (1844~, 8). 2–4 issues each. 174 countries now have a history.
- Rule check: South Sudan's Wikipedia-only "39th province" and constitution date removed; Somalia's unconfirmed "over 1,000 killed" web-history claim removed; Senegal's 1863–1900 event now cites the Musée protestant as well as Wikipedia. Where sources disagree (Rwanda's mission start 1907/1908 and closure counts, Sudan's missionary expulsion 1962/1964, Namibia, Eswatini's Allison 1844/1845) both are given. Senegal and Seychelles rest on few sources; their Wikipedia-only items are dates, marked as such in the text. Notes in `.omc/research/church-history-africa/<iso>.md`.
- Excluded-group scan: Jehovah's Witnesses and Latter-day Saints only as survey or census categories; 召會 hits are 神召會.
- Verified: check script, 145 unit tests, build, headless Chrome (11 pages, one photo loaded, no CSP blocks or page errors, globe and picker count 174, timeline 1,885 entries). Data only.

## 2026-12-11 - LukeMap Church: Africa history, part 3 (10 countries)

- Same process as the earlier batches (brief `.omc/research/church-history-brief.md`, progress `.omc/research/church-history-progress.md`); researchers on Sonnet.
- New: Liberia (1821~, 9 events), Lesotho (1833~, 10), Libya (1962~, 8), Morocco (1892~, 9), Madagascar (1818~, 12; 1 photo credited), Mali (1923~, 7), Mauritania (no first year, 6), Mauritius (1814~, 10), Malawi (1875~, 10), Mozambique (1882~, 10). 3–5 issues each. 163 countries now have a history.
- Skipped (note only, fewer than 3 sourced events): Comoros (`.omc/research/church-history-africa/km.md`).
- Rule check: where sources disagree (Liberia's Providence church 1821/1822, Madagascar's ban and baptism dates, Mozambique's Berthoud arrival 1877/1887, Mauritius's Anglican church 1825/1828, Lesotho's Catholic arrival 1862/1863) both are given. Wikipedia-only items are dates, marked as such in the text (Morocco's EEAM 1958, Lesotho's Morija). Undated WCC figures use asOf 2026. State Department reports were read as ecoi.net, hrvoices.org or (Morocco 2010) Jewish Virtual Library copies, labelled in the source entry. Notes in `.omc/research/church-history-africa/<iso>.md`.
- Excluded-group scan: clean; 召會 hits are 神召會.
- Verified: check script, 145 unit tests, build, headless Chrome (10 pages, one photo loaded, no CSP blocks or page errors, globe and picker count 163, timeline 1,783 entries). Data only.

## 2026-12-11 - LukeMap Church: Africa history, part 2 (11 countries)

- Same process as the earlier batches (brief `.omc/research/church-history-brief.md`, progress `.omc/research/church-history-progress.md`); researchers on Sonnet.
- New: Djibouti (1960~, 4 events), Algeria (1843~, 11), Egypt (1854~, 9), Eritrea (1866~, 8), Ethiopia (1866~, 10), Gabon (1842~, 7), Ghana (1828~, 12), The Gambia (1821~, 8), Guinea (1918~, 7), Equatorial Guinea (1843~, 10), Guinea-Bissau (1940~, 7). 3–5 issues each, no photos. 153 countries now have a history.
- Rule check: Gabon's WCC membership figure has no date, so its asOf was changed from a Wikipedia-borrowed 2016 to 2026. Where sources disagree (Algeria's church closures and believer counts, Ghana's Harris converts, Gambia's Christian share, Guinea's CMA entry year) both versions are given. Djibouti and Guinea-Bissau rest on few sources (Wikipedia and a personal site for some Djibouti dates; one biography for most Guinea-Bissau events); kept because the claims are dates, attributed in the text. Notes in `.omc/research/church-history-africa/<iso>.md`.
- Excluded-group scan: Jehovah's Witnesses and Mormons only as "not recognised"; 召會 hits are 神召會.
- Verified: check script, 145 unit tests, build, headless Chrome (11 pages, no CSP blocks or page errors, globe and picker count 153, timeline 1,690 entries). Data only.

## 2026-12-11 - LukeMap Church: Africa history, part 1 (11 countries)

- Same process as the earlier batches (brief `.omc/research/church-history-brief.md`, progress `.omc/research/church-history-progress.md`); researchers on Sonnet.
- New: Angola (1878~, 10 events), Burkina Faso (1921~, 8), Burundi (1928~, 9), Benin (1843~, 6), Botswana (1857~, 9), DR Congo (1878~, 7), Central African Republic (1918~, 9), Republic of the Congo (1909~, 8), Côte d'Ivoire (1913~, 9), Cameroon (1843~, 10), Cape Verde (1901~, 8). 3–4 issues each, no photos. 142 countries now have a history.
- Rule check: DR Congo's Wikipedia-only ordinance number and name period removed; where sources disagree (Angola's Baptist start 1878/1879, Côte d'Ivoire's Methodist autonomy, Cameroon's Duala Bible 1862/1872, Burundi's first Anglican bishop) both are given. The Republic of the Congo's "about 150,000 members" checked against the encyclopedia page. Many State Department reports were read as ecoi.net or hrvoices.org copies, labelled as such. Notes in `.omc/research/church-history-africa/<iso>.md`.
- Excluded-group scan: Jehovah's Witnesses and Latter-day Saints only as context (Burundi bans, census lists "not Protestant"); 召會 hits are 神召會.
- Verified: check script, 145 unit tests, build, headless Chrome (11 pages, no CSP blocks or page errors, globe and picker count 142, timeline 1,597 entries). Data only.

## 2026-12-11 - LukeMap Church: North America history, part 2 (11 countries)

- Same process as the earlier batches (brief `.omc/research/church-history-brief.md`, progress `.omc/research/church-history-progress.md`); researchers on Sonnet.
- New: Antigua and Barbuda (1756~, 7 events), Barbados (1627~, 9), The Bahamas (1648~, 11), Belize (1812~, 11), Dominica (1787~, 7), Grenada (1784~, 10), Saint Kitts and Nevis (1625~, 9), Saint Lucia (1809~, 6), Panama (1851~, 11), Trinidad and Tobago (1790~, 11), Saint Vincent and the Grenadines (1780~, 8). 2–5 issues each, no photos. 131 countries now have a history; North America is complete.
- Rule check: Trinidad and Tobago's Wikipedia-only "33.4% Protestant" removed. Barbados's Codrington estate figures (119–152 enslaved, 410 in the compensation claim, 1703 transfer) checked against the UCL Legacies of British Slavery page. State Department reports were often blocked, so several islands use census figures via local news, Pew, PROLADES or older State Department copies, each labelled. Notes in `.omc/research/church-history-north_america/<iso>.md`.
- Excluded-group scan: Jehovah's Witnesses only as "not Protestant" in census lists; 召會 hits are 神召會.
- Verified: check script, 145 unit tests, build, headless Chrome (11 pages, no CSP blocks or page errors, globe and picker count 131, timeline 1,504 entries). Data only.

## 2026-12-11 - LukeMap Church: North America history, part 1 (11 countries)

- Same process as the earlier batches (brief `.omc/research/church-history-brief.md`, progress `.omc/research/church-history-progress.md`). Researchers for this batch ran on Sonnet after the usage limit stopped the first attempt; partial files were checked and finished.
- New: Canada (1750~, 15 events), Mexico (1864~, 13), Cuba (1871~, 11), Dominican Republic (1824~, 11), Haiti (1817~, 10), Jamaica (1664~, 13), Guatemala (1882~, 13), Honduras (1839~, 11), El Salvador (1896~, 10), Nicaragua (1849~, 11), Costa Rica (1848~, 11). 3–4 issues each, 7 photos credited. 120 countries now have a history.
- Rule check: Wikipedia-only numbers removed (Cuba "membership doubled in the 1990s"; Mexico "four others" and "twelve relatives"; Dominican Republic "29 members"); Costa Rica's seminary link reworded to what Mission 21 says. El Salvador's state-of-exception details cite a blog summarising the 2022 State Department report, labelled as such, because no copy of the report could be opened. Notes in `.omc/research/church-history-north_america/<iso>.md`.
- Excluded-group scan: Jehovah's Witnesses and Latter-day Saints only as context (UMAP internees, survey categories, "not counted as Protestant"); 召會 hits are 神召會.
- Verified: check script, 145 unit tests, build, headless Chrome (11 pages, photos, no CSP blocks or page errors, globe and picker count 120, timeline 1,404 entries). Data only.

## 2026-12-11 - LukeMap Church: South America history (11 countries)

- Same process as the earlier batches (brief `.omc/research/church-history-brief.md`, progress `.omc/research/church-history-progress.md`).
- New: Argentina (1818~, 13 events), Bolivia (1898~, 12), Chile (1836~, 14), Colombia (1844~, 12), Ecuador (1896~, 12), Guyana (1743~, 11; Jonestown only as context), Peru (1889~, 13), Paraguay (1886~, 11), Suriname (1667~, 11), Uruguay (1844~, 11), Venezuela (1832~, 11). 3–4 issues each, 28 photos credited. 109 countries now have a history.
- Rule check: Guyana's three Library of Congress links were guessed addresses; replaced with the countrystudies.us pages actually read, labelled as a reproduction. The PROLADES chronology is cited where it now lives (ranchocolibri.net) because prolades.com returns 404. Notes in `.omc/research/church-history-south_america/<iso>.md`.
- Excluded-group scan: Jehovah's Witnesses and Latter-day Saints only as "counted separately" or "category also includes"; 召會 hits are 神召會.
- Verified: check script, 145 unit tests, build, headless Chrome (11 pages, photos, no CSP blocks or page errors, globe and picker count 109, timeline 1,275 entries). Data only.

## 2026-12-09 - LukeMap Church: Europe history, last batch (8 countries; Europe complete)

- Same process as the earlier batches (brief `.omc/research/church-history-brief.md`, progress `.omc/research/church-history-progress.md`).
- New: Andorra (no start year: no source dates a lasting congregation; 9 events), Cyprus (1878~, 9; the 1974 division written neutrally, the north only via the State Department report), Liechtenstein (1869~, 8), Luxembourg (1815~, 8), Monaco (1925~, 8), Montenegro (1921~, 8; Adventists counted as Protestant, as Pew and the Polish census do), Malta (1815~, 11), Kosovo (1984~, 9; independence written neutrally). 3–4 issues each, 17 photos credited. 98 countries now have a history.
- Skipped with a note only (fewer than 3 sourced Protestant events): Vatican City and San Marino (`.omc/research/church-history-europe/va.md`, `sm.md`).
- Rule check: Luxembourg's "1,300 registered" (Wikipedia only) removed. Excluded-group scan: Jehovah's Witnesses only as "counted separately" in Montenegro's census; 召會 hit is 神召會.
- Verified: check script, 145 unit tests, build, headless Chrome (8 pages, photos, no CSP blocks or page errors, globe and picker count 98, timeline 1,144 entries). Data only.

## 2026-12-09 - LukeMap Church: Europe history, batch 3 (11 countries)

- Same process as the earlier batches (brief `.omc/research/church-history-brief.md`, progress `.omc/research/church-history-progress.md`).
- New: Greece (1828~, 11 events), Bulgaria (1857~, 12), Russia (1576~, 14), Ukraine (1789~, 14), Belarus (1553~, 11), Moldova (1814~, 10), Serbia (1745~, 10), Croatia (1551~, 10), Bosnia and Herzegovina (1864~, 8), Albania (1890~, 11), North Macedonia (1873~, 9). 3–4 issues each, 30 photos credited. 90 countries now have a history.
- Rule check: Wikipedia-only numbers removed from Serbia, Greece, Russia and Belarus (sent back to their researchers); Belarus also lost two claims no opened source confirmed. Ukraine's recent wartime items rest on single sources (Forum 18, Christian Post), attributed. Notes in `.omc/research/church-history-europe/<iso>.md`.
- Excluded-group scan: Jehovah's Witnesses only as context (Greek court cases, a Ukrainian source title); 召會 hits are 神召會.
- Verified: check script, 145 unit tests, build, headless Chrome (11 pages; one Bosnia photo was slow on the first run and loaded on the re-run; no CSP blocks or page errors, globe and picker count 90, timeline 1,074 entries). Data only.

## 2026-12-09 - LukeMap Church: Europe history, batch 2 (11 countries)

- Same process as the earlier batches (brief `.omc/research/church-history-brief.md`, progress `.omc/research/church-history-progress.md`).
- New: Austria (1522~, 13 events), Belgium (1523~, 12), Czechia (1575~, 13; Hus 1415 and the Unity of the Brethren 1457 are events, but the checker takes start years from 1500), Hungary (1521~, 14), Ireland (1536~, 13; the Republic only), Spain (1869~, 13), Portugal (1838~, 11), Italy (1532~, 14), Romania (1543~, 14), Slovakia (1520~, 12), Slovenia (1550~, 10). 3–5 issues each, 33 photos credited. 79 countries now have a history.
- Rule check: Czechia's "about 78,000 by 1787" (Czech Wikipedia only) was removed. Dropped one photo: File:Juan Bautista Cabrera Ivars.png (Spain), whose Commons source is a SlideShare deck. Several early events in Romania, Portugal, Italy and Ireland rest on Wikipedia for dates only; see each `.omc/research/church-history-europe/<iso>.md`.
- Excluded-group scan: Jehovah's Witnesses only as "counted separately" in Portugal's census; 召會 hits are 神召會.
- Verified: check script, 145 unit tests, build, headless Chrome (11 pages, photos, no CSP blocks or page errors, globe and picker count 79, timeline 954 entries). Data only.

## 2026-12-09 - LukeMap Church: Europe history, batch 1 (11 countries)

- Same process as the Asia batches (brief `.omc/research/church-history-brief.md`, progress `.omc/research/church-history-progress.md`). The researchers stopped at the usage limit once and were resumed; the shared web-search allowance ran out partway, so they worked more from pages fetched directly.
- New: Netherlands (1525~, 14 events), Switzerland (1519~, 13), Denmark (1526~, 15), Norway (1537~, 15), Sweden (1527~, 15), Finland (1527~, 15), Iceland (1540~, 11), Estonia (1523~, 13), Latvia (1521~, 12), Lithuania (1557~, 10), Poland (1525~, 13). 3–5 issues each, 37 photos credited. 68 countries now have a history.
- Rule check: numbers that rested on Wikipedia alone were removed from the Netherlands, Iceland and Lithuania files (sent back to their researchers). Some events in Switzerland, Sweden, Finland and Poland still lean on Wikipedia for wording (not numbers); see each `.omc/research/church-history-europe/<iso>.md`. Finland cites the Library of Congress country study through a reproduction (country-studies.com, labelled as such) because loc.gov could not be reached.
- Excluded-group scan: Jehovah's Witnesses and Latter-day Saints only as non-Protestant context in the Norwegian and Swedish statistics.
- Verified: check script, 145 unit tests, build, headless Chrome (11 pages, photos, no CSP blocks or page errors, globe and picker count 68, timeline 815 entries). Data only.

## 2026-12-09 - LukeMap Church: Asia history, batch 4 (11 countries)

- Same process as the earlier batches (brief `.omc/research/church-history-brief.md`, progress `.omc/research/church-history-progress.md`). Three researchers stopped at the usage limit and were resumed after it reset.
- New: Kazakhstan (1880~, 15 events), Maldives (no start year: no recognised church ever; 8), Oman (1893~, 7), Palestine (1845~, 11; West Bank and Gaza only, Jerusalem left to the Israel file without taking a side), Qatar (1951~, 8), Saudi Arabia (1917~, 9), Syria (1849~, 10), Tajikistan (1929~, 8), Turkmenistan (1901~, 9), Uzbekistan (1877~, 11), Yemen (1863~, 9). 3–4 issues each, 12 photos credited. 57 countries now have a history.
- Dropped one photo: File:AkMetchet.jpg (Uzbekistan). Commons describes it as the Khan's estate in Khiva, not the Mennonite settlement, and gives no reason for public domain.
- Uncertainties per country in `.omc/research/church-history-asia/<iso>.md`; single-source points include Oman's 2016 service (one blog), Saudi Arabia's 1919 trip and Qatar's 1988 worship easing (Wikipedia, written as "reported"). Excluded-group scan: Jehovah's Witnesses only as context (Syria ban, a Forum 18 headline for Tajikistan); 召會 hits are 神召會.
- Verified: check script (only committed + this batch listed), 145 unit tests, build, headless Chrome (11 pages incl. the Maldives page without a start year, photos, no CSP blocks or page errors, globe and picker count 57, timeline 669 entries). Data only.

## 2026-12-08 - LukeMap Church: Asia history, batch 3 (11 countries)

- Same process as batch 2 (brief `.omc/research/church-history-brief.md`, progress `.omc/research/church-history-progress.md`).
- New: United Arab Emirates (1951~, 10 events), Afghanistan (1951~, 10), Azerbaijan (1819~, 10), Bahrain (1892~, 9), Brunei (1931~, 8), Bhutan (1965~, 9), Iraq (1850~, 11), Iran (1834~, 13), Jordan (1860~, 11), Kyrgyzstan (1882~, 11, no free photos found), Kuwait (1910~, 10). 3–4 issues each, 22 photos credited. 46 countries now have a history.
- Uncertainties per country in `.omc/research/church-history-asia/<iso>.md` (e.g. Bhutan's 1960s mission hospitals rest mainly on one source; Christian estimates for Bhutan range from about 19,300 to 30,000). Excluded-group scan: Latter-day Saints only as context (Azerbaijan registrations); every 召會 hit is 神召會 (Assemblies of God).
- Verified: check script (only committed + this batch listed), 145 unit tests, build, headless Chrome (11 pages, photos, no CSP blocks or page errors, globe and picker count 46, timeline 564 entries). Data only.

## 2026-12-08 - LukeMap Church: Asia history, batch 2 (12 countries)

- User: "할수있는국가는 전부 다해봐" (every country that can be done). Batches of 10–12 researchers in parallel; shared brief `.omc/research/church-history-brief.md` (Manmin Central Church added to the excluded groups); progress in `.omc/research/church-history-progress.md`.
- New: Sri Lanka (1642~, 15 events), Nepal (1952~, 12, no free photos on Commons), Pakistan (1849~, 15), Bangladesh (1796~, 13), Laos (1902~, 12), Macau (1807~, 11), Timor-Leste (1930~, 8), Türkiye (1820~, 12), Israel (1833~, 13; Jerusalem sites without taking a side), Lebanon (1823~, 13), Georgia (1817~, 11), Armenia (1823~, 11; the Basel mission at Shusha, now in Azerbaijan). 3–4 issues each, 34 photos credited. 35 countries now have a history.
- Uncertainties per country in `.omc/research/church-history-asia/<iso>.md`. Excluded-group scan: Jehovah's Witnesses only as context (Georgia mob attacks, Armenia alternative service).
- Verified: check script (only committed + this batch listed for the site, since the next batch was being written at the same time), 145 unit tests, build, headless Chrome (12 pages, photos, no CSP blocks or page errors, globe and picker count 35, timeline 452 entries). Data only.

## 2026-12-08 - LukeMap Church: Asia history, first batch (10 countries)

- User: "다음작업?" → chose "아시아 역사 채우기". Same process as the pilot (`.omc/plans/church-history-world.md`): one researcher per country in parallel, writing to `content/church-history/README.md`; photo credits from Commons and the check script run once at the end.
- New: India (1706~, 15 events), Vietnam (1911~, 13), Thailand (1828~, 14), Singapore (1819~, 13), Hong Kong (1841~, 12), Myanmar (1813~, 12), Malaysia (1641~, 15), Mongolia (1990~, 10; the 1817 mission was in Buryatia, now Russia), Cambodia (1923~, 11), North Korea (1884~, 12; pre-1945 kept short, kr.json has the rest). 4–5 issues each, 17–46 opened sources each, 31 photos (all credited, none taken out). 23 countries now have a history; the globe colours them.
- Dropped one Vietnam photo (a 1934 pastor's boat) whose Commons copy came from Facebook with a watermark. Each researcher's uncertainties (unopened census tables, sources that disagree, single-source facts from 2026) are in `.omc/research/church-history-asia/<iso>.md`; the text gives both readings where sources differ. Scanned for the excluded groups: only mentioned as context (Latter-day Saints in Mongolia), never counted; "神召會" in vn/mm is the Assemblies of God.
- Verified: 23 of 23 files pass the check, 145 unit tests, build, headless Chrome (10 new pages in ko/en/zh-TW, every photo loads, no CSP blocks or page errors, globe and picker count 23, timeline Asia filter). Data only, no code changed.


## 2026-12-08 - LukeMap Church: a globe on /church

- User: "이거 church는 왜 지도돌아가는게 아니지?" → chose "나라 색칠 + 교회 점". Plan `.omc/plans/church-globe.md`.
- `/church` now opens with a turnable globe (`src/components/church-globe.tsx`); the country cards, the timeline card and the index by continent are below it. Countries with a published history are coloured; hover shows the name; a click flies there (1.4 s, none with reduced motion) and opens the country's page. A country picker with a "보기" button does the same (it works before the globe is up and when it fails; arrow keys only change the choice). Korea, Taiwan and France show their churches as clustered dots (`/api/churches?country=..&shape=points`, [lng, lat] to 0.001°); from zoom 3 a dot opens that country's church map, below that a click means the country (Korea and Taiwan are mostly dots when the globe is seen whole). Cooperative gestures (Ctrl/⌘ + scroll, two fingers on phones), since the page scrolls past the globe. No outside requests (no basemap), no new packages.
- `public/assets/world.json` (Natural Earth 110m outlines, public domain) gained each shape's ISO code (`i`, assigned by the file's alpha-3 order, checked with 111 capitals inside their own outline) and lost the unused `k` flag. The 31 countries too small for it are dots at the capital (`SMALL_COUNTRIES`, `src/lib/church-globe.ts`); a test checks every country in `countries.json` has one or the other. `globeZoom` moved to `src/lib/map-style.ts` (the home globe is unchanged).
- Review (code-reviewer): no HIGH; fixed the three MEDIUM (picker did nothing until the globe loaded and never when it failed; picker navigated on every arrow key; option order sorted by each machine's locale, a hydration risk: now sorted on the server with the page's locale) and most LOW (hover names after a language switch, a dot click flying out before opening the map, a `history` flag for the colour and count, focus lost to a disabled picker, "© OpenStreetMap" by the church dots, cursor left as a pointer). Verified: 145 unit tests, tsc, build, headless Chrome 17/17 (globe draws, picker, legend, dots for kr/tw/fr, no outside requests, hover names, Korea click → flight → history, picker change alone stays, picker → United States, zoomed dot → Korea church map, English, phone layout, no page errors).

## 2026-12-08 - LukeMap Church: Protestant history for every country (phase 1)

- User: "왜 3국가만이지? 모든 국가를 최대한 긁어오고 … 나라별 역사 사진 있는 사이트" → "모든나라할껀데 연도별로나 태그나 데이터를 정리하면서 유용하게 쓰면 좋겠는데"; photos: Wikimedia Commons; church map stays kr/tw/fr ("역사만 먼저 늘리기"); "이대로 진행"; drafts: "그냥 다 공개해" (every file that passes the check is published). Plan `.omc/plans/church-history-world.md`.
- Data: one file per country, `content/church-history/<iso>.json`, all three languages inside, so year, tags, photo and sources are shared (shape and writing rules: `content/church-history/README.md`). 10 tags (종교개혁, 선교 시작, 성경 번역, 교회·교단 설립, 분열·연합, 부흥, 박해·순교, 교육·의료·사회, 정치·법, 통계); `countries.json` lists 199 countries (UN members, Taiwan, Hong Kong, Macau, Kosovo, Palestine, Vatican) with continent and page name. kr/tw/fr were merged from their 9 per-language files (text unchanged, tags added).
- Checks: `scripts/church-history-check.mjs` (schema, tags, every event and issue cited, year label matches from/to, https only, photo license) writes `src/lib/church-history-files.ts`, the files the site imports; `scripts/church-history-images.mjs` fills photo credits from the Commons API (public domain, CC0, CC BY, CC BY-SA only). Commons now serves sized copies from thumb.wikimedia.org: the first run dropped 25 good photos for that; restored from the researchers' records, and the script now stops on an unknown address instead.
- Pages: `/church/history` (world timeline: century, tag, continent, search, 80 a page, plain links and a GET form), `/church/<country>` for every country with a file (kr/tw/fr keep the map), tag chips and photos with author and license on country pages, `/church` gets the timeline card and an index by continent with each country's first year, sitemap lists the timeline and every published country. CSP img-src adds upload/thumb.wikimedia.org. Client components import `church-history-meta.ts` only (no country data in the browser).
- Pilot: 10 countries researched in parallel (us, gb, de, br, ng, ke, cn, jp, ph, id): 12–15 events and 3–5 issues each, 24–38 opened sources each, 36 photos. Each researcher listed what it could not confirm or where sources disagreed (kept with the reports; the text gives both readings where they differ). Dropped one Brazil photo (Gunnar Vingren) whose Commons source is only "Google". Some facts after mid-2026 (e.g. Brazil's October 2026 election, Kenya's Shakahola sentencing in November 2026, the 2026 Open Doors list) come from the sources the researchers opened and were not checked further.
- Review (code-reviewer): fixed the HIGH (the timeline was always noindex: every link carries ?lang=, so it counted as filtered) and the rest: repeated ?q= crashed the page, photo page/license links unchecked (now Commons file pages and https only; one http license link upgraded), no <h1> on history-only pages, ?century=0, out-of-range page, century headings with a century chosen, "21th century", "Photography:" credit label, range labels without an end year, tag/continent lists kept in step by a test, images script writes nothing until every lookup is done. Verified: 144 unit tests, tsc, build, headless Chrome (country pages in three languages with photos loading, timeline filters and pages, no CSP blocks, no page errors, phone layout), sitemap and robots per page.

## 2026-12-07 - LukeMap Church (/church): church history and church maps by country

- User: "루크맵이랑 다른걸로 기독교맵을 하나 하고 싶은데 … 나라별로 교회 히스토리 이슈도 보여주고, 나라별 교회지도 … 나아가 유료는 수련회장이나 각종 컨퍼런스 광고까지". Chose: same site at `/church`, the wordmark switches services; first version = history + church map; churches from OpenStreetMap + member requests an admin approves; history drafted by Claude, published by the operator. Plan `.omc/plans/christian-map.md` approved ("이대로 진행"), "개신교만", name "루크맵 처치" (LukeMap Church / 路克地圖 教會). Paid listings are later.
- Database (`202612070001_churches.sql`, applied): `churches` (published/hidden, `verified_at` = touched by an admin or a request, the import leaves it alone) and `church_requests` (new/edit, members only, 5 a day, RLS: own rows; admins all). RPCs `submit_church_request`, `admin_review_church_request`, `admin_set_church_status`. `202612070002_church_request_fixes.sql` (applied): edits may leave the address empty, approving an edit keeps a hidden church hidden, a request's spot must fit its country (an edit may stay near its church) and an edit names a church of that country, anon cannot call the RPCs.
- Import (`scripts/import-osm-churches.mjs`, `church-osm-lib.mjs`, weekly `.github/workflows/church-sync.yml`, Tuesdays): Overpass per country (France: denomination-tagged only), Protestant families from tags and names; Catholic/Orthodox/LDS/Adventist/JW and the groups Korean denominations call heretical (하나님의교회 세계복음선교협회, 신천지, 기쁜소식선교회/대한예수교침례회, 통일교, 천부교) left out even when tagged Protestant; in Taiwan also 召會/基督徒聚會所 and 真耶穌教會 (user: "빼기"; 神召會 stays). Guards: minimum rows per country, at most a quarter of a country hidden at once, verified rows never touched. Imported: kr 4,901 published (52 hidden by the sect filter), tw 837 published (83 hidden: 召會, 基督徒聚會所, 真耶穌教會; hidden by name in the database because Overpass was at capacity, the same rule the weekly import now applies), fr 1,594.
- Pages: `/church` (country cards), `/church/korea|taiwan|france` (tabs 역사·이슈 / 교회 찾기; list + clustered map, search, denomination and region filters, directions links, "+ 우리 교회 등록하기", "정보 수정 요청"), `/me/churches` (my requests), admin section "교회 등록·수정 요청" (approve, reject with reason, hide / show again). `BrandSwitch` on the event and church wordmarks. History drafts (`content/church-history/*.json`, kr/tw/fr × ko/en/zh-TW) stay hidden until `status: "published"`; `?preview=1` shows them (noindex). Analytics does not count /church pages.
- Review (code-reviewer): no HIGH; fixed the MEDIUM and LOW items (hidden church re-published by an edit approval, admin queue cut at 60 rows, a map-picked church past the list page, unordered paging and verified-after-read rows in the import, no mass-hide guard on the SQL path, sitemap listing half-published history, edits blocked when OSM had no address, preview lost on tab change, `in` on an object for denominations, no "show again", country/position not checked). Second pass: the import's re-read sent 500 ids in a URL (over the limit from the second weekly run) → batches of 150; country checks also in the RPC; admin status lookup in batches with an error line; the pending count is exact.
- History drafts, first fixes after the review list (user: "바로 고칠 수 있는 것부터 고쳐줘"): EXPLO '74 registrants 313,000 → 323,419 (국민일보 2014 added as a source; 3,407 overseas → about 3,400, sources differ by one); 안식교 dropped from Taiwan's 1949 list; Taiwan's Protestant estimate says it includes 참예수교회, which the map leaves out. All still drafts.
- Addresses: user: "근데 왜 교회별 상세주소없어?" — OSM gives an address for only 40% (kr), 44% (tw), 24% (fr). Chose "채우기": `202612070003_church_geo_address.sql` (applied) adds `churches.geo_address`, looked up from the position by `scripts/fill-church-addresses.mjs` (Geoapify reverse geocoding, nearest building within 50 m, in each country's order; '' = nothing close). Korea: only the road and number come from Geoapify, after its 시·도/구 proved wrong (a church in 부천 came back as "서울 용산구", many Seoul churches as 용산구), so the place is the church's own OSM region ("경기도 부일로763번길 43"). First run: 1,500 Korean churches → 1,462 addresses (Korea now 3,412 of 4,901 with an address); left: kr 1,451, tw 464, fr 1,206. Kept apart from `address` so the weekly import does not erase it; the import and an approved edit clear it when a church moves > ~50 m. The API shows `address || geo_address`. The free Geoapify credits are shared with the site's address search, so it runs about 1,500 a day: `node --env-file=.env.local scripts/fill-church-addresses.mjs --sql DIR` then apply the files.
- 시·군·구 (user: "정확한 주소는 왜안대?", chose "오픈스트리트맵 행정구역"): `202612070004_church_district.sql` (applied) adds `churches.district`, set by the import from the OSM admin boundaries (Korea only: admin_level 6 = 시·군·구, 7 = the 39 일반구 inside cities, named with their city: "부천시 소사구"; a place in two cities gets no 일반구). Looked-up addresses now read "경기도 부천시 소사구 부일로763번길 43"; the existing 1,462 were rewritten in place (1,446; the other 16 are in 세종, which has no 시·군·구). Import run: 4,901 churches, 4,852 with a district, nothing hidden. A changed district clears the looked-up address like a move does (only once a district was set, so the first run kept them). The fill script ignores the district on admin-changed rows. Review (code-reviewer): approve; fixed the prefix check, the two-city 일반구, the stale address and the duplicate merge. API cache key → v3.
- Addresses, second run (same day, user chose "지금 1,000곳만" to leave Geoapify credits for the site's address search): 1,000 Korean churches → 951 addresses with 시·군·구, 49 nothing close. Korea now 4,363 of 4,901 with an address; left: kr 451, tw 464, fr 1,206.
- Verified locally: tsc, 136 unit tests, build; rolled-back SQL tests of both migrations; headless Chrome 23/23 (landing, brand menu, history draft with sources, churches tab with map, search, filters, row links, guest login prompt, `?at=`, English/zh-TW without Korean, phone layout with the map between filters and list, API, no page errors).

## 2026-12-07 - Darts: review fixes for the pull-and-release version

- The four dart commits from the other computer (branch `ccr-b2256ca5-h71wci`, adf51ca..7a812f5) were fast-forwarded onto main after tsc, 131 tests, build and a headless Chrome run; user: "코드 검토도 돌려봐".
- Review (code-reviewer): no HIGH; fixed all MEDIUM and LOW:
  - A pinch on the aim map fired a shot (the second finger was ignored): a second pointer cancels the pull; only the primary pointer starts one.
  - A double tap on ← went back, then hit the "back to LukeMap" link in its place (or went back twice): the view changes at once, `pushed` is cleared before `history.back()`, and that link ignores clicks for 0.5 s after leaving a result.
  - Focus after a throw waited one frame, which can come before React's commit: it now moves to ← in an effect once the result view is in place; leaving a result focuses the map when focus fell to the page.
  - The dots and the URL were rewritten on every press and release: the dots follow `mapReady`, and an unchanged URL is not replaced.
  - Forward onto a result entry while aiming (or back after changing choices on a result) left a stale `?at=` or old choices in the URL: popstate replaces it with the URL of what is shown.
  - The press that closes the phone choices panel no longer starts a pull; arrow keys wrap instead of snapping to ±120° and leave the list alone; no context menu (Android long press) while aiming; one hidden live region for the result (the phone hides the summary row), none on the hint; "링크를 복사했어요." resets when an older throw is opened; random throws settled inland once; unused `fireButton`, `swingDeg` and old comments removed.
- Verified locally: tsc, 131 unit tests, build; headless Chrome 17/17 (pinch does not shoot, one-finger pull after a pinch, panel close press, Space throw and focus on ←, one history entry, double click on ← stays aiming without `at`, forward, Space twice, Taiwan in English with the live region, reduced motion, no page errors) and phone holds of 0.1–1.5 s before release all shoot.

## 2026-12-06 - Darts: no "다시 던지기" button; a real dart

- User: "다시던지기가 필요한가?" → chose "← 버튼으로 돌아가기". The result view has no "다시 던지기" button; the top bar's ← goes back to aiming there (the phone's back button and Space/Enter too), and leaves the page while aiming. Focus moves to it after a throw.
- User: "처음에 던지기할때 화살좀 디자인 다시". The dart (launcher, flight, landing) is now a steel point, a knurled barrel, a shaft and blue kite flights with a spine; the launcher keeps only its ground shadow.
- Verified locally: 131 unit tests, build; headless Chrome on Pixel 7 (launcher idle and pulled, a throw, ← back to aiming). No page errors.

## 2026-12-05 - Darts: "다시 던지기" below the map

- User: "저 던지기 버튼이 맘에 안들어" → chose "지도 밖 아래로". The result view no longer has the big black button over the map: "↺ 다시 던지기" sits beside "링크 복사" in the result's summary row (focus goes there after a throw; Space/Enter still return to aiming). The result zoom no longer leaves room at the bottom for it. The floating "던지기" button remains only with reduced motion.
- Verified locally: 131 unit tests, build; headless Chrome on Pixel 7, 375×553 and desktop (random throw, then "다시 던지기" back to aiming). No page errors.

## 2026-12-05 - Darts: pull and release (slingshot), landing circle, shadow flight and impact

- User: "꾹눌러쏘기랑 애니메이션이 맘에 안들어 좋은 소스좀 보고와봐". Researched mobile slingshot games (drag back, dotted preview, capped power), flick darts (reviews: imprecise), golf 3-click meters, top-down "fake height" arcs and game-feel talks (squash and stretch, short screen shake). Proposed pull-and-release with a landing circle + shadow arc + impact; user: "해바".
- Aim: press anywhere on the map and pull back; the dart goes the opposite way, farther the longer the pull (capped at 38% of the map's short side, 110–220px; 12px dead zone, so a tap does not shoot). The dart lands somewhere in a blue circle that grows with power and an unsteady hand and shrinks while the finger holds still (src/lib/dart.ts `pullAim`, `steadyAfter`, `spreadKm`, `scatter`, unit-tested). The map does not pan or zoom while aiming (it does in the result view). Keyboard: ←/→ direction, ↑/↓ power (Shift: bigger steps), Space/Enter shoots with a still hand.
- Removed: the swinging direction, the power gauge and "꾹 눌러서 쏘기". "속도" became "난이도: 쉬움/보통/어려움" (the circle's size). Random throws fly from the launcher too; reduced motion keeps the single "던지기" button (no flight).
- Flight: the shadow slides along the ground while the dart rises and falls over it (a parabola, peak 30% of the distance, 50–150px), turned along its path and larger when high. Landing: the dart sticks tail-up, squashes and its tail shakes, a dust ring spreads and the map shakes for 0.2s, then the result zooms in. A sea landing keeps the splash.
- Verified locally: tsc, 131 unit tests, build; headless Chrome on Pixel 7 (pull, steady circle, flight and impact frames, splash, a tap does not shoot), desktop keys and Space in the result view, reduced motion and back. No console errors.

## 2026-12-05 - Darts: phone layout, launcher, sea option, and fixes after a throw

- User (phone screenshot of /dart): asked for an assessment, then "전부개선하고 쏜 이후도 버그있어 다 점검 후 수정". No separate plan file: the changes are the assessment's list, approved as a whole (Antigravity CLI not installed here).
- Phone layout: one top row (back, title, a choices button showing the country, 시·도, kind, weekend and the event count). The choices open as a panel over the map, so the map keeps its size; it closes on a tap outside or Escape. "찾을 행사" and "게임 설정" are labelled groups on phone and desktop. In the aim view the summary row is hidden and "랜덤" sits beside the hint.
- Map: Korea's aim view uses the mainland, Jeju and Ulleungdo (not the bounds out to Dokdo), with a smaller launcher gap (14%) and bottom padding, so the country fills the phone's width. Country and province names are hidden on this map.
- Launcher: a dashed arc for the swing range, a base and a dart with white flights (it read as the blue "my location" arrow).
- Sea option: "바다에 빠지면: 다시 쏘기 / 가까운 땅에" select chip instead of an on/off chip that looked like a chosen filter.
- Bugs after a throw, reproduced in headless Chrome on a phone viewport:
  - The phone's back button left the game (and its throws). Showing a dart is now a history entry; back returns to aiming, and "다시 던지기" goes through it.
  - Darts landed in the basemap's sea next to the coast (the outlines have 68–603 points). `settleInland` (src/lib/dart.ts, unit-tested) moves a landed dart straight away from the nearest edge until it is 5 km inland (less on small islands). It applies to random throws, aimed hits and "가까운 땅에".
  - A dart far from every event showed raw coordinates. It now reads "허허벌판 · 가장 가까운 행사는 {place}, {distance}".
  - The "풍덩!" notice wrapped into two lines (its width was half the map). The result view's button is compact, so it covers less of the rings.
- Verified locally (public Supabase key, network allowed for the project and tiles): tsc, 130 unit tests, build; headless Chrome on Pixel 7, 375×553, desktop 1366×820, Taiwan in English and reduced motion. No console errors. Poster thumbnails could not load here (culture.go.kr not reachable), so they were not checked.

## 2026-12-04 - Darts redesigned to the site's own layout; single player, speed level, optional sea

- User: "다트 너무 AI스럽고 안이뻐 … 여러명 초대해서 하는건 필요없어 … 왔다갔다 속도 레벨 / 바다로 빠지는 건 옵셔널 … 기존 디자인과 튀지 않도록".
- Layout: `/dart` is now a country page (`.country-page--split`: white list panel + map) built from `CategoryChips`, `SelectChip`, `EventListItem`, the masthead and `.list-view__chip`. No gradients, emoji or glass cards; ink #222 and blue #1f5fd1 only. Results are the site's event rows (with distance), not a custom poster grid. Phone: filters, map, summary, list stacked.
- Removed: players, turns, names on pins, fullscreen, `cleanPlayers`. The 🎯 emoji on the map page's "다트" button is an SVG icon (`DartIcon`).
- Added: speed (느리게/보통/빠르게, a multiplier on the swing and gauge periods) and "바다에 빠지기" (on: splash and retry; off: `nearestLand` moves the dart to the closest point of the outline's edge, nudged inland).
- Review fixes: `nearestLand` searches the outline's edges (the first ring-search version froze up to ~0.4 s); the map is resized before each fit; the phone map keeps 42dvh; focus goes to the shoot button after a throw; the summary text is a standing live region; Space/Enter leave the map credit's toggle alone; selects blur after a change so Space shoots.
- Verification: tsc, 129 unit tests, build, headless Chrome 23/23 (desktop, phone 390 and 375x553, Taiwan in English).

## 2026-12-04 - Darts: aim and shoot (direction swing + power gauge), page design; deck mouse drag

- User: the deck did not move by dragging, ♥ count cut off → mouse drag pages the deck (60px or more, a drag is not a poster click); the deck's ♥ kept the shared 36px height (commit a4d21aa).
- User (screenshot of the dart button): "텍스트랑 디자인 무슨일이야… 게이지나 세기 방향 조절해서 활쏘는것처럼". Asked how; user: no score ("점수가 높다고 지역 고를 때 무슨 장점?") — aiming well is the skill (you land where you want to go); "누르고 있다가 놓기", sea → "풍덩! 다시".
- Aim view: a dart launcher below the landing area swings (src/lib/dart.ts `launchSetup`, `swingAt`); press (button, Space/Enter, touch) locks the direction, holding runs the power gauge (`powerAt`), release shoots on an arc to `aimSpot(launch, bearing, reachAt(power))`. Off the country's land: splash + "풍덩! 땅을 벗어났어요. 다시 쏴요", same player again. On land: the result view as before; Space or "다시 던지기" returns to aiming. "랜덤으로 던지기" keeps the random throw; reduced motion uses it as the main button.
- Design: one control panel (gauge, hold button, hint, count + random link), SVG dart instead of the emoji, weight 700 instead of a synthesized 800.
- Review (code-reviewer) fixes: a shared `?at=` link's zoom was overridden by the aim fit; pointercancel/blur cancel instead of shooting; players locked mid-flight; camera stopped before the flight is measured; links keep their own Enter; no redundant per-frame map updates.
- Verified locally: tsc, 129 unit tests (every part of Korea within reach of some direction/power), build, headless Chrome aim 14/14 (swing, key/mouse/touch hold, splash, random, reduced motion, phone, shared-link camera), darts 39/39, swipe 35/35 + drag 9/9.

## 2026-12-04 - Mouse wheel in 넘겨보기; 넘겨보기/다트 buttons to the top right

- User (screenshot of the deck): "스크롤로 안넘겨지네?" — with mandatory snapping Chrome pulled each wheel notch (~100px) back to the same poster. Now the whole deck handles the wheel: one poster per notch or trackpad gesture (fading or shrinking tail keeps the lock; sideways jitter cancelled from the first event; pinch zoom and the detail dialog left alone).
- User: "다트 버튼도 위치가 애매한데 우측상단이 나을거 같기도" → desktop: "넘겨보기" and "다트" beside saved/account at the map's top right (icons only from 701 to 1100px so the chips bar keeps room); phone: two round buttons at the end of the 전체/축제/전시/공연 row. Removed from the list summary row and the phone sheet heading (its title shows in full again).
- Review (code-reviewer) fixes: preventDefault on the first wheel event, decaying deltas extend the lock, wheel over the deck's buttons pages too, tablet widths icons-only, leftover comments/dead CSS.
- Verified locally: tsc, 127 unit tests, build, headless Chrome 12/12 (placement desktop/768/900/phone, wheel notches, up, trackpad burst, strong flick, jitter, over side buttons, no hydration errors), swipe 35/35, darts 39/39.

## 2026-12-04 - Map darts ("지도 다트 던지기", /dart)

- User: "미니게임같은것도 넣고싶은데" → asked for ideas with sources first → "지도 다트 던지기 하자"; unlimited throws; "화면 가득차서… 게임전용 풀페이지로… 사람들 다같이 보여서". Plan `.omc/plans/map-dart.md` (Claude; approved, including the DB check change).
- Page `/dart` (src/app/dart/page.tsx, src/components/dart-game.tsx): full screen, no site header/footer/tools; country, 시·도 (Korea), 종류, 이번 주말; big "던지기" and Space/Enter; full-screen toggle; "함께 하기" names (up to 8) with turns and named pins; flight animation (none with reduced motion), rings 10/30/50 km, result card ("🎯 명중!" / "근처에 행사" / "허허벌판…" with the nearest five), place from the nearest event, up to 8 posters → existing detail (via 'dart'); "다시 던지기", "링크 복사" (`?…&at=lat,lng`, noindex), throw history.
- Landing (src/lib/dart.ts, unit-tested): uniform by area over land (country outline via d3 `geoContains`); a 시·도 → its events' box (+8 km); France → the area with events (Paris); after 2000 misses an event's spot.
- Results follow the current choices (card, dots and a shared link agree); event points cached 10 minutes per country and day.
- Entry: 🎯 "다트" link next to "넘겨보기" (desktop list, phone sheet), carrying country, 시·도, category and weekend. `/dart` in the sitemap.
- Migration `202612040002_analytics_dart.sql` (applied): analytics path '/dart', via 'dart'; admin summary counts it.
- Review (code-reviewer) fixes: Space after clicking a button with the mouse throws instead of pressing it again (keyboard-focused controls keep their own key); "링크 복사" keeps the choices; results recomputed from the current filters; options and history locked during a flight; a shared spot stays in the URL until placed; turns start with the first player and reset when names change; zoom padding capped on short screens; live region only on the headline; focus moves to the result after a keyboard throw; 기타 not passed to the game.
- Verified locally: tsc, 127 unit tests, build, headless Chrome 38/39 (the one miss was the test expecting a literal "," where the copied URL has "%2C"; reopening that link gave the same result). Test event views with via 'dart' reached the production analytics table from these checks.

## 2026-12-04 - Poster swipe ("포스터 넘겨보기") and strip arrows

- Traffic check first (analytics_hits, last 45 days): 22 visitors in 25 days, almost no search arrivals yet; "겨울" searched 6× with 0 results, a typo ("불꼿축제") too. Too little traffic to steer by numbers.
- User: "오락적인 기능… 둘러보기가 편하진 않잖아?" → "포스터 넘겨보기", asked how it picks (by region? random?). Plan `.omc/plans/poster-swipe.md` (Claude; approved "이대로 진행", including the DB check change).
- Also from the user's screenshot: the "지금 가기 좋은" strip could not be scrolled with a mouse → ‹ › buttons on desktop (hover + fine pointer), hidden at either end (commit 49649a6).
- Deck: "넘겨보기" button on country / 시·도 / 시·군·구 pages (desktop summary row, phone sheet heading); takes the page's own conditions (place, search, filters); `?swipe=1` reopens it (noindex). Full screen, one poster per screen: CSS scroll snapping on phones (swipe up), ↑/↓ keys and buttons on computers; ♥ (existing hearts), share, "자세히 보기" (existing detail, analytics via 'swipe').
- Order (src/lib/swipe-order.ts, unit-tested): candidates on now or starting within 14 days (all if under 20), daily seeded shuffle (same day + conditions = same order), HOT in the first ten, no third of a category (and, on the country deck, of a 시·도) in a row when the rest allows it, posters seen on the device in the last 7 days at the end. Data: every listed event has a poster; Korea 574 (공연 355, 전시 163, 축제 56), so plain random would be mostly Seoul performances.
- Server: `/api/swipe-deck` (ids, category, 시·도 + HOT ids); posters load ten at a time through `/api/map-posters`.
- Migration `202612040001_analytics_via_swipe.sql` (tested in a rolled-back transaction, then applied): analytics via also accepts 'swipe'; admin summary shows it.
- Review (code-reviewer) fixes: opening the deck is a history entry (phone back closes it); the page behind is inert while open; a failed poster batch shows "다시 시도"; loading shows as a notice over the deck, not a card in it (Chrome re-snaps to a snapped card and followed a trailing "loading" card to the end); stale batches from a reloaded deck are dropped; the counter leaves out ids without a poster; tapping the poster opens the detail; HOT placed before the single spread (stays in the first ten, runs ≤ 2); deck API cached 5 minutes at the edge; admin share includes swipe.
- Verified locally: tsc, 120 unit tests, build, headless Chrome 35/35 (desktop and phone, filters carried, order stable, seen last, detail + via, ♥ parity, back closes, focus kept inside, noindex, English, no hydration errors) plus a failed-batch retry check. Test event views with via 'swipe' reached the production analytics table from these checks.

## 2026-12-03 - District (시·군·구) pages

- User: "다음 작업을 기획해보자" → "동네(시·군·구) 페이지". Plan `.omc/plans/district-pages.md` (Claude; Antigravity CLI not installed; approved "이대로 진행", including the DB change).
- Data check: the 2nd address word is a 시/군/구 for 595 of 598 listed Korean events (Sejong has none); 123 districts, 50 with ≥ 3 events. Names repeat across 시·도 (중구 ×5), so a district always sits under its 시·도.
- Migration `202612030001_event_districts.sql` (tested in a rolled-back transaction, then applied): stored generated column `events.district`, index, view `event_districts` (listed count per 시·도 + district), readable by anon.
- Pages: `/regions/<시·도>/<시·군·구>` (and `?region=&district=` on the country page for searches): title/h1 "서울특별시 종로구의 축제와 행사", topic pages "서울특별시 종로구 공연", 4-level breadcrumb, canonical; noindex under 3 listings; a district the 시·도 does not list → 404. Queries narrow through `applyPlace` (region_code + district).
- "동네별로 보기" chip row (src/components/district-chips.tsx) on 시·도 and district pages, desktop list and phone sheet: districts by count, top 8 then "더 보기" (all are links), current marked, "{시·도} 전체". Filters, sort and search keep the district; another 시·도 drops it. Event detail: "{district} 행사 더 보기" while the event is listed.
- Sitemap: district pages and district × 축제/전시/공연/이번 주말 with ≥ 3 events (December: 143 district URLs, 1,302 total), counted through the cached topic counts.
- Review (code-reviewer) → migration `202612030002_event_districts_stricter.sql` (applied): the 1st address word must be a 시·도 and the 2nd must not be a 시·도 or "…도시" ("대한민국 서울특별시 …", "인천 송도국제도시 …" gave wrong districts); 1,095 events with a district, 123 districts.
- Review fixes: a failed district lookup on a district page is an error, not a 404; an unknown `?district=` redirects to the page without it; chip links keep only category/theme/this weekend and hide counts while filters narrow; the row also shows on a 시·도 with one district; screen-reader separator and "더 보기" aria-controls; sitemap counts are settled one by one, and a run with a failure is not cached.
- Verified locally: tsc, 111 unit tests, build, HTTP QA 22/22 (district) + 32/32 (SEO), headless Chrome 10/10 (chips, filters, 더 보기, phone sheet, no hydration errors); re-review APPROVE.

## 2026-12-02 - Search topic pages, event share cards, RSS and Daum line

- User: "다음 작업은?" → "방문자 늘리기". Plan `.omc/plans/search-and-share.md` (Claude; approved "이대로 진행").
- Audit first: robots, sitemap (1,113 URLs), event titles/descriptions/JSON-LD and Google verification were already in place; gaps were the share image (a 302 to the source site's poster), noindex topic pages, and no Naver/Daum setup.
- Topic pages: a country or region page narrowed by exactly one category (not "기타"), theme, or "이번 주말" gets its own title, h1 and description ("대한민국 축제", "서울특별시 이번 주말 행사", "Christmas: events in South Korea", "{title} N개를 지도에서 확인하세요…"). Indexed when it has ≥ 3 listings, with default sort and map view (season themes only in their window); two topics, tags, search, map area or other dates stay noindex. `src/lib/seo.ts` (pageTopic, explorerHeading, sitemapTopics), shared by the server title and the client h1.
- Sitemap adds topic pages with ≥ 3 events: countries × categories, year-round and in-season themes, weekend; Korean regions × categories and weekend (December: 73 topic URLs, 1,186 total).
- Share card `/og/event/<id>?lang=`: 1200×630 PNG with category, title, date, place and brand; the poster is drawn only for hosts that may be resized (culture.go.kr, paris.fr, Taiwan); TourAPI (KOGL Type 3, no alteration) and member uploads keep the original poster as og:image. Poster fetch: 4 s timeout, streamed 8 MB cap, JPEG/PNG/GIF bytes; resized to 720×1020 JPEG with sharp (bundled with Next.js; GIFs, about a fifth of culture.go.kr posters, need it), else a text card. Korean (and Traditional Chinese) fonts are fetched explicitly with a timeout; on failure or any render error → 307 to /og, not cached. Only `?lang=<locale>` URLs render (others 308). Cached a day; a missed poster an hour.
- `/rss.xml`: 50 newest listed Korean events (for Naver Search Advisor). `robots.txt` is now a route so `DAUM_WEBMASTER_PIN` can add Daum's ownership line; the proxy skips rss.xml.
- Sitemap topic counts cached an hour (`unstable_cache`); RSS uses the lists' "not ended" rule.
- Review (code-reviewer): approve; fixed font-failure caching, cache-busting query strings, uncached sitemap counts, 500s, title overflow, RSS end dates, stream cap, stale window, proxy on og/.
- Checks: `npm test` 110 (new topic tests in scripts/seo.test.mjs), typecheck, build; local `qa-seo.mjs` 32/32 (cards kr/fr/TourAPI 1200×630, og tags, index/noindex matrix, sitemap 1,186 URLs with 73 topics, RSS 50 items, robots with and without the Daum PIN); browser check of topic h1 on desktop and phone, no hydration errors; cards viewed for kr, fr, tw, a long title, a GIF poster and a TourAPI event.

## 2026-12-01 - "실시간 HOT" ranking and "최근 댓글" feed

- User (after posting a comment, "잘 돼"): show the comments and heart/popularity order somewhere — "실시간 HOT, 댓글". Plan `.omc/plans/hot-and-comments-feed.md` (Claude; approved "이대로 진행").
- Data was thin (3 days: Korea 10 viewed events, France 1, Taiwan 0; 1 heart, 1 comment), so views count too.
- Migration `202612010003_hot_and_recent_comments.sql` (tested in a rolled-back transaction, then applied): `hot_events(country, today, limit)` — listed events by the last 72 h: view sessions ×1, official-link clicks ×2, hearts ×3, visible comments ×4; nothing until 3 events have activity. `recent_comments(country, limit)` — newest visible comments on published events (masked names, no user ids). Both public, read-only. `popular_now` is no longer used by the site.
- Country first page (desktop list and phone sheet), under "지금 가기 좋은": 🔥 실시간 HOT (ranked 1–5, "더 보기" to 10; ♥/💬 all-time, 조회 72 h; rows open the detail, via `popular`) and 💬 최근 댓글 (5 newest: masked name · "n분 전", two lines, event title; opens the event). The top-bar chip "🔥 지금 인기" became "🔥 실시간 HOT" (selects the 10); admin summary label renamed.
- Review (code-reviewer): approve; two leftovers (stale comment, admin label) fixed.
- Checks: SQL (kr 10 rows, top 8 = 1 view + heart + comment; fr/tw 0; anon can't read comments directly); `npm test` 107, typecheck, build; local browser `qa-hot.mjs` 14/14 (HOT ranked with the user's comment event first, 더 보기 10, recent comment opens its event, chip lists 10, France/Taiwan hidden, filtered page none, English, phone, no page errors).

## 2026-12-01 - Hearts and comments on events

- User: "행사마다 댓글달거나 하트 이런거 눌러주는게 있으면 좋겠어". Decisions: hearts for anyone (one per browser), comments for Google members, names masked. Plan `.omc/plans/hearts-comments.md` (Claude; approved "이대로 진행" incl. the production migration).
- Migrations (applied to production; each first run in a rolled-back transaction against the live DB with fake users): `202612010001_hearts_comments.sql` — `event_hearts` (RLS own rows, published events, ≤ 200/h), `event_comments` (no direct access; `post_comment` members only, 1–500 chars, ≤ 5 per 10 min / 30 per day, masked name; `list_comments` visible only, `mine` flag; `delete_comment` own; `report_comment` members, 3 reports → hidden; `admin_comments` / `admin_set_comment_status`), `comment_reports`, `event_reaction_counts` (public, kept by triggers so `events.updated_at` never moves), `popularity_signal` + 2 × hearts (14 days). `202612010002_hearts_comments_fixes.sql` (review): +1/−1 count triggers (a recount lost concurrent updates), skip when the event itself is being deleted (a hard DELETE failed), reports before an admin's review no longer re-hide a restored comment (`reviewed_at`), per-user advisory locks for the comment/heart limits, duplicate hearts pass the limit, names from the Google identity (user metadata is editable), counts recomputed.
- App: `src/app/actions/reactions.ts` (load, more, toggle heart, post, delete, report; database hints → messages), `src/components/event-reactions.tsx` (♥ button beside 공식 안내/저장/공유 — guests get an anonymous session in the browser first; comments under the detail: form for members, "Google로 로그인하고 댓글 쓰기" for guests returning to the event, 삭제/신고, 더 보기), list rows "♥ 12 💬 3", `/admin` comment table (reported first) with 숨기기/다시 보이기. Counts load with every listed event (one query per page).
- Review (code-reviewer, reproduced in a Postgres 16 container): the three migration defects above (fixed by the follow-up), parallel limit bypass (locks), double "더 보기" duplicates, a posted comment hidden after a failed first load, list counts not read by screen readers — fixed.
- Checks: `npm test` 107, typecheck, build; SQL tests (guest heart, heart as someone else blocked, guest comment/report blocked, direct read blocked, 6th comment blocked, empty/501 blocked, 3 reports hide, restore lasts, masked 김**/Ma***/박*/방문자, Google name 홍** over metadata, counts, hard delete); local browser `qa-hearts.mjs` 11/11 as a guest (♥ 0 → 1, kept after reload, other browser not hearted, list ♥ 1, login prompt, unheart back to 0, phone, no page errors). Writing a comment as a member was not run in the browser (needs a Google sign-in).

## 2026-12-01 - Weather layer on the country maps

- User: "지도 날씨 표시 해줘"; plan `.omc/plans/map-weather.md` (Claude; approved desktop + phone).
- Map control "날씨 보기" (cloud-sun, under 내 주변 보기) on country maps only (not the home globe or the location picker); off by default, remembered in the browser. Phones: the round control becomes a two-button pill.
- `GET /api/map-weather?country&day` (day = yesterday..today+7 in the country; 30 min edge cache) → `getMapWeather` reads `weather_daily` (already filled daily from Open-Meteo for the cells of listed events: kr 44, tw 15, fr 3) inside the country bounds. Minimal `weather_daily` type added to `database.types.ts`.
- `src/components/map-weather.tsx`: each label ("☀️ 6° / -2°", "💧70%" from 50%; `weatherIcon`/`mapWeatherLabel` in `src/lib/weather.ts`, WMO codes) drawn once into a canvas image (no glyph dependence) in a symbol layer: under city/town names and the grid/event layers (events stay clickable), above province/road/water names (otherwise most labels vanished when zoomed out). Collisions thin labels. Caption "오늘 날씨 · Open-Meteo" (credit, CC BY 4.0); with 이번 주말 it shows Saturday ("12. 5. (토) 날씨").
- Data checked against Open-Meteo directly (Seoul today 12.1° / 3.4°). The cell south of Jeju (33.0, 126.5) is a sea grid point (19° / 19°); events near Seogwipo fall in it — left as is.
- Review (code-reviewer): phone caption covered the map-credits (i) button, desktop caption covered the 5,000-point note, labels hid place names, a one-frame wrong caption — fixed (caption beside (i) and hidden with a tall sheet; above the note; layer order; idle = loading).
- Checks: `npm test` 107 (icons, labels, weekend day), typecheck, build; local browser `qa-weather.mjs` 15/15 (API 44 cells and validation, toggle on/off, remembered, weekend Saturday, English, Taiwan/France, globe without button, phone, no page errors).

## 2026-12-01 - "{place} 한눈에": a chosen region or map area grouped by tag

- User saw it in a Naver Map clip: choose a place, its events are gathered by tag and listed. Chose "지역·지도 영역 요약" (not a venue card or nearby grouping), desktop and phone. Plan `.omc/plans/area-summary.md` (Claude; approved).
- `src/lib/area-summary.ts` `buildAreaSummary`: from the map points of the region / `?bounds=` area (loaded with tags; no extra query), groups = in-season themes, year-round themes, (category, tag) pairs (a tag counted under the category holding most of its events, as the tag filter needs one), categories; ≥ 2 and < all, same member set dropped, ≤ 8 chips, in-season first then by size. First 3 groups carry ≤ 3 preview events (on now ending soonest, then soonest to start); their cards come from one `getMapPosterEvents` call. `matchesTheme` mirrors `themeClause` (DB folds accents too: en_US.UTF-8).
- `src/components/area-summary.tsx` above the list (desktop panel and phone sheet), only on page 1 with no category/tag/theme and no selection: "📍 서울특별시 한눈에", chips with counts (tap = that filter, region/area/search kept), previews (row opens the poster dialog), "모두 보기 ›", 접기/펼치기 remembered in the browser. Year-round theme icons moved into the theme table.
- Shown only when the points are exactly the listed events (not over the 5,000 cap, not a date order that leaves out ended/undated events), so each count is what a tap lists.
- Review (code-reviewer): count mismatch under sort=soon/ending and the 5,000 cap (guard above), `toLocaleString` without locale (also fixed in the top bar), phone padding selector — fixed.
- Checks: `npm test` 106 (`scripts/area-summary.test.mjs`), typecheck, build; local browser `qa-area.mjs` 23/23 — Seoul: 연말·새해 16, 크리스마스 10, 공연 232, #콘서트 138, 전시 64, #연극 41, 데이트 38, #뮤지컬 31, each equal to the list after tapping; area search, collapse, preview dialog, English, phone, no page errors.

## 2026-12-01 - Season chips on the desktop top bar

- User: "계절 칩 해줘"; plan `.omc/plans/season-chips.md` (Claude; approved "이대로 진행"). Phones unchanged.
- `src/lib/event-themes.ts`: six season themes with an icon and an "MM-DD" window (every year, the country's local date; a window may wrap the new year): 🎄 크리스마스 11-20–12-25, 🎆 연말·새해 12-01–01-03, ❄️ 겨울 축제 01-04–02-29, 🌸 봄꽃 03-10–04-30, 🎇 여름 축제 07-01–08-31, 🍁 단풍·가을꽃 09-20–11-19. `seasonThemesOn(day)`, `YEAR_ROUND_THEMES`. They reuse the theme filter and URL (`?theme=christmas`, noindex like other themes) and work all year.
- Desktop bar: in-season chips with count > 0 after the date chips (≤ 2 extra head counts); computed on the server and passed as `seasons`, so they also show on event-link pages without counts. The list/phone theme chips stay year-round only (a chosen season theme shows so it can be cleared); `getThemeCounts` counts year-round themes only.
- Words checked against live titles ("트리" matched 트리오). Review (code-reviewer): 국화⊂한국화, 유채⊂유채화, noel (names), 일출⊂성산일출봉, 스케이트⊂스케이트보드 → 국화축제/국화전시, 유채꽃, dropped, 일출제/일출축제, 스케이트장; leap day in the winter window; chips missing when counts are null — fixed.
- Live today: 크리스마스 kr 24 / fr 14 / tw 8; 연말·새해 kr 36 / tw 2 (France 0 → hidden).
- Checks: `npm test` 101 (season windows incl. wrap and 02-29), typecheck, build; local browser `qa-season.mjs` (chips and counts in 3 countries, chip 24 = list 24, toggle off, English labels, event-link page, phone unchanged, no page errors).

## 2026-12-01 - First scheduled syncs checked; Taiwan feed keeps an event's row when its listing changes

- User: "이어서 해줘" (continue: check the first scheduled syncs). All four green: TourAPI (inserted 21, refreshed 35), Culture info (119 / 477), Paris (88 / 336, retired 2), Taiwan's first scheduled `--apply` (inserted 8, refreshed 47, retired 3; 55 public). Published now: kr 634, fr 419, tw 55. Weather runs to 12-07, analytics rollup to 11-30.
- Found: the 3 "retired" Taiwan events were the national office's copies (`Event_A15010000H_*`) dropped from the feed, while city offices' copies of the same events remained; the sync hid the old rows and inserted new ones, so those event links changed (old ones 404). No saves or views were lost this time (0 / 0), so the 3 rows were left as they are.
- Fix: `pairReplacements` (taiwan-feed-lib) pairs a newly seen listing with a published, upcoming row that just left the feed when the duplicate key matches and the dates overlap; the new listing takes over that row (same id, so links and saves survive) instead of insert + retire. An insert whose derived id is already used gets a fresh UUID. The takeover only touches a row that is still published. Log line gains "taken over N".
- Review (code-reviewer): apply path correct (order, unique key, next-run dedupe). Noted: `--sql` mode doesn't read the DB (documented as first-seed only); a rare path where the other listing already exists as a hidden row still swaps rows (needs an image-check failure first) — left.
- Checks: `npm test` 100 (+1 pairing test), dry run against today's feed.

## 2026-11-30 - Desktop map top bar: region menu + quick chips with counts

- User (screenshot of the desktop region chip row): the bar over the map only lists regions; make it richer like Naver Map. Claude proposed ideas; user chose "1+2+4" (`.omc/plans/top-bar.md`): season chips and map layers later. Phones unchanged (user: no phone-specific extras, the site is informational).
- `src/components/discover-bar.tsx`: one `📍 {region} ▾` menu (`<details>` with the same crawlable region links, closes on Escape / outside click / choice) replaces the 17-chip row; then chips with counts: ☀️ 지금 가기 좋은 / 🔥 지금 인기 (only when the strip has picks; tapping lists exactly those events as a selection, again clears), 📅 오늘, 🗓️ 이번 주말, ⏳ 곧 끝나요, 🌙 밤 나들이, 👶 아이랑, 💑 데이트, 🏯 전통·역사. Theme chips moved up from the desktop left panel. A chip with 0 hides unless active.
- New date filter `when=ending` (started, last day today..today+2; a one-day event without an end date counts on its day), also in both date selects. New theme `night` (tag night + 야경/야간/빛축제/불꽃/별빛/일루미네이션/nocturne/nuit/燈會/燈節/夜間/夜市 …).
- Counts: `quickCountsFor` (explorer-page) — 7 head counts per listing page, scoped to region/search/category/area; failure → chips without numbers; not run for event-modal pages.
- Review (sonnet): undated one-day events missing from 곧 끝나요, the bar not hidden on phones before hydration (`.discover-bar` in the ≤700px hide rule), menu z-index, looser Chinese night words — fixed.
- Checks: `npm test` 99, typecheck, build; local browser `qa-topbar.mjs` 17/17 (chip counts, menu open/Escape/navigate, 곧 끝나요 chip 26 = list 26, toggle off, picks selection, night theme, phone has no bar, no page errors).

## 2026-11-29 - "Good to go now" (weather-aware) and "popular now" strips

- User asked for "지금 인기 / 지금 가기 좋은" picks where the weather matters; plan `.omc/plans/now-picks-weather.md`, Open-Meteo chosen, done after the sort/filter work.
- Migrations `202611300004_now_picks.sql` (+ `202611300005` label fix): `weather_daily` (0.5° cells, public read, written only by `store_weather` with the analytics key, days older than a week dropped), `weather_cells` (cells of events listed now or within two weeks, ≤ 200; 58 today), `event_setting` (festival or outdoor words/tags → outdoor; exhibition/performance → indoor), `popularity_signal` (14 days: view sessions + 2×outbound + 3×saves; internal), `now_picks` (open today or this weekend; 0.45 timeliness + 0.30 weather fit + 0.15 popularity; forecasts older than 30 h ignored; returns reason codes only) and `popular_now` (only when the country's signal sums to ≥ 30 over ≥ 3 events — not yet). `via` accepts `now`/`popular`; admin summary `picks {via: sessions}`.
- Cron `/api/cron/weather` daily 21:00 UTC (06:00 KST): Open-Meteo 7-day daily forecast in batches of 50 cells → `store_weather`. Seeded once by hand for today (406 rows) so the strip had weather before the first run.
- Strip "지금 가기 좋은" on the plain first page of each country (phone sheet, and now also above the desktop list), badges like "오늘까지 · ☀️ 6° · 야외 나들이" / "🌧️ 8° · 실내라 괜찮아요"; "지금 인기" appears once there is enough signal; falls back to this weekend's strip with fewer than 3 picks. Live today: Seoul clear and cold, Paris rain → indoor exhibitions first.
- Not done: distance from the visitor (needs location on the server), per-hour weather.
- Verification: PGlite (cells, reasons, rain → indoor before outdoor, clear Busan before rainy Seoul, weekend uses Saturday's forecast, stale forecasts ignored, popular bar, via, summary, anon privileges); `npm test` 98 (`scripts/weather.test.mjs`), typecheck, build; local dev on live data (desktop + phone, card opens send `via: "now"`).

## 2026-11-29 - Recommended order, no empty chips, category colours

- User picked "기본 정렬·필터 다듬기" from the UI review and, mid-way, asked for marks telling performances from festivals (list and map dots). Plan `.omc/plans/sort-and-filters.md` (Claude, approved "(1) first"); the "now / popular + weather" recommender is planned separately in `.omc/plans/now-picks-weather.md` (Open-Meteo chosen) for later.
- Default order is now **추천순** (`sort` absent = `recommended`): on now and ≤ 14 days or starting within 7 days → longer runs on now (ending sooner first) → 8–30 days → later → undated → over. Relative to today, or the first day of a later date filter. `ranked_event_ids(ids, day)` (migration `202611300003_listing_rank.sql`) orders the ids of the filtered list (one extra id-only query); only the page's 24 rows are loaded with images. Over 5,000 matches or an RPC error falls back to newly added. Old "최신 등록순" is `sort=latest` "새로 추가된 순"; default URLs stay indexable, other orders `noindex`.
- Category chips hide categories with no listed events in the country (`category_counts`; Korea loses 기타, France 공연); theme chips hide empty themes (head counts with `themeClause`). A chosen value always stays visible. No counts = all shown.
- "이번 주말" shows how many matches run 3 days or less ("주말 기간 행사 26개" of 341 today); recommended order puts them before months-long exhibitions.
- Category colours (`CATEGORY_COLORS`): dot + coloured name on every list row and chip; map points coloured by category, clusters by a category with ≥ 60% of their events (MapLibre `clusterProperties`), else slate. Selected marker now dark navy (exhibition took the blue).
- Verification: PGlite run of the ranking/count functions (bucket edges, weekend day, hidden/empty input, ended imports); `npm test` 93 (sort defaults updated), typecheck, build. Migration applied to the live DB first (additive). Local dev on live data: 624 events over 26 pages with no duplicates or gaps, chips as above, `?category=other` keeps its chip, weekend note, map colours, phone sheet heading (weekend note moved under the chips so the heading isn't cut).

## 2026-11-29 - Empty search results: one way out and picks

- User asked for recommendations when a search finds nothing; Claude planned it (`.omc/plans/zero-result-suggestions.md`, Antigravity not on this PC) and the user approved it as planned.
- An empty first page now shows one alternative, the first that finds something: the same words without region/filters ("필터 없이 찾으면 N건"), then with several words the single word that finds the most (filters kept), then "did you mean" (closest listed title/region/venue). Below it up to 6 picks from the same country. Pages with results run no extra queries; empty pages stay `noindex`.
- Migration `202611300001_search_suggestions.sql`: `pg_trgm`; `suggestion_candidates` (internal; listed = published, not cancelled, not over, imported only until they end), `search_suggestion`, `recommended_events` (ids only; 0.4 popularity from 14 days of views + 2×outbound, 0.3 timeliness, 0.2 relevance to region/category/tag/words, 0.1 freshness; poster then ending sooner break ties), `analytics_hits.via = 'suggestion'` on event views opened from a pick, `record_analytics_v2(…, p_via default null)` (old 18-argument calls still resolve), admin summary `suggestions {zeroSearchSessions, clickedSessions}`.
- `202611300002_search_suggestion_jamo.sql`: Korean typos compared as decomposed jamo (NFD) with bar 0.58. On live data a one-letter typo scored 0.25 by syllables, 0.60 by jamo: 불꼿축제→운정호수공원 불꽃축제, 호두까끼인형→호두까기인형, 크리스머스→크리스마스 caught; 빛축제/부산불꽃 no longer get weak matches. Known loose match: 서울숲→서울시복지재단; tune with the admin zero-result list.
- Verification: PGlite run of the analytics + new migrations (old call shape, via checks, suggestions incl. excluded events and other countries, ordering with and without views, limit cap, summary counts, rollup, anon privileges); `npm test` 93 (new `scripts/zero-result.test.mjs`), typecheck, `npm run build`. Applied both migrations to the live DB; anon can run `search_suggestion`/`recommended_events` only. Local dev against the live DB (public key only): typo → suggestion → 1 result, filters → "3건", two words → "'호두까기인형'만 맞는 행사 3건", English copy, phone sheet, pick opens send `via: "suggestion"`.

## 2026-11-29 - Admin statistics, richer anonymous analytics, daily rollup

- User wanted visitor country/traffic and an admin statistics view. Antigravity/omc were not on this PC, so the user had Claude write the plan (`.omc/plans/admin-analytics.md`); user chose "as planned", committing straight to `main`.
- Migration `202611290001_analytics_insights.sql`: `analytics_hits` gains `visitor_country` (Vercel `x-vercel-ip-country`, `XX`/missing → null), `device` (mobile/tablet/desktop from the UA, UA itself not stored) and kinds `search` (normalized query ≤ 60 chars + result count), `filter` (when/category/tag/theme/sort/view value) and `outbound` (official/directions+service/calendar_google/calendar_ics/source). One row per session per search result, filter value and link; at most 50 filter rows per session. `record_analytics_v2`; v1 kept so the deployment before this one keeps recording. `traffic_totals` today-visitors counts only page/event views.
- `analytics_daily` rollup (Seoul days, top 100 referrers / 200 queries per day, rest `(other)`), `rollup_analytics_daily` (idempotent; first run backfills raw; never re-rolls a day whose raw may be purged) and admin-only `admin_analytics_summary(7|30|90)` (rolled days from the rollup, today and unrolled days live from raw; period visitors exact while the period fits raw retention).
- Cron now daily `0 18 * * *` UTC (03:00 KST): rollup, then purge with `ANALYTICS_RETENTION_DAYS` (30–365, default 90); a failed rollup skips the purge.
- Search queries with emails, URLs, phone-like numbers (≥ 9 digits) or 6+ digit runs are dropped. DNT/GPC, bots, localhost and previews still excluded. Not tracked on `/events/[id]` pages (not an analytics path, as before).
- `/admin` statistics section on top: totals, conversion, daily table, visitor country, device, locale, content country, referrers, links, top events with clicks, searches, zero-result searches, filters.
- Verification: SQL exercised in PGlite against the analytics migrations (ingest/dedup/checks/cap/rollup idempotency/purge safety/summary/roles); `npm run typecheck`, `npm test` 87, `npm run build` passed. Later the same day both migrations were applied to the live DB via the Supabase MCP and verified.

## 2026-11-27 - Taiwan: weekly import from the tourism activity feed

- User picked "대만 행사 채우기": Taiwan had 3 current events (six hand-curated, half ended) against Korea 769 and France 395. The Taiwan Tourism Administration feed (`…/v2.0/Zh_tw/EventList.json`, OGDL-1.0, daily, no key) lists 134 current events, all with coordinates and images, Chinese only (no English feed). Owner chose original Chinese text (as Paris keeps French).
- `scripts/import-taiwan-feed.mjs` (Paris pattern: dry run / `--sql` / `--apply`, MIN_EVENTS 20, MIN_KEPT_SHARE 0.7, public RLS check, leaving events hidden) + `scripts/taiwan-feed-lib.mjs` + `.github/workflows/taiwan-sync.yml` (Mondays 02:30 UTC). Filters: notices/apps/stamp-point campaigns/subsidies/shopping lotteries/tour packages/tentative listings/classes (title, and the first 120 chars of the description), > 200 days, unknown venue; same event from several agencies merged (title without year/punctuation, 台→臺, + region; already-published listing, then national listing, then lowest ID; images checked before choosing so a duplicate stands in); current curated entries and their other listings skipped. Dates: only the paired `T16:00:00` start / `T15:59:59` end (midnight stored as UTC) is shifted.
- Images: city tourism hosts `kinmen.travel`, `hualien.travel`, `newtaipei.travel`, `www.twtainan.net`, `www.ali-nsa.net` allowed (migration `202611270001_taiwan_feed.sql`, `RESIZABLE_POSTER_HOSTS`, CSP); bare `gov.tw`/`taiwan.net.tw` apex no longer accepted. `khh.travel` (Kaohsiung) answers 403 outside Taiwan, so its ~18 events are skipped.
- Review (opus): 3 medium (lone 4 pm starts shifted a day, a feed copy of the curated butterfly season, dedupe before the image check) and lows (APP matching "Happy", 台/臺, code-point slicing, apex hosts, campaigns via description) fixed.
- Applied with the owner's approval: migration, then 54 rows via `--sql` → 57 current published Taiwan events (54 feed + 3 curated). By category: festival 28, other 19, exhibition 6, performance 1. `npm test` 83.

## 2026-11-27 - Signed-in state is visible

- User: Google sign-in works on lukemap.vercel.app but "doesn't feel signed in" (the header icon and menu looked the same before and after). Picked "name initial + greeting".
- Signed-in members: the person icon becomes a blue circle with the name's first letter (`nameInitial()` in `src/lib/auth.ts`, whole code points; no name → filled person glyph); the mobile menu row reads "{name}님" (ellipsis when long), title/aria-label "{name}님 · 내 계정". Guests and anonymous posters see the old icon.
- Greeting once after sign-in: `/auth/callback` sets a 120 s `festiva-welcome` cookie on success only; `AccountProvider` reads and deletes it and shows "{name}님, 반가워요" (or "로그인했어요") for 3.5 s in the existing toast style.
- Review: hide timer moved to its own effect (StrictMode re-run left the toast up in dev); toast uses the trimmed name.
- Address check: `lukemap.vercel.app` serves and the old domain 308-redirects (path and query kept), but canonical / og:url / sitemap / robots still said `world-map-imtc` after the owner's redeploy — `NEXT_PUBLIC_SITE_URL` not yet in effect; rechecked after this deploy.
- Checks: `tsc` clean, `npm test` 76, build OK, avatar/menu/toast screenshots at 1280 and 390 (`qa-member.mjs`, markup swapped in since a Google session cannot be made headless).
- After this deploy the new address took effect everywhere: canonical/og:url/robots/sitemap (1,139 URLs, 0 old) on `lukemap.vercel.app`; qa-m8 25/25.
- Google Search Console: URL-prefix property `https://lukemap.vercel.app/`, HTML-tag method via `GOOGLE_SITE_VERIFICATION` (owner set it in Vercel; redeployed by pushing this entry). Naver postponed by the owner.

## 2026-11-26 - Map posters: smooth zoom (no reload look)

- User: zooming still looks like a reload / blinks. Recorded on production (poster add/remove, image loads, 50 ms ticks): one zoom step removed and re-added up to 26 posters, up to 19 showed as empty circles while their images loaded, and posters came back 2–3 s after the zoom. Cause: cluster lookups ran one after another (~0.7 s), then faces were fetched and only then their images, and every refresh dropped posters before the replacements were ready.
- `event-map-posters.tsx`: cluster lookups in parallel (20 leaves each); a poster is rendered only when its thumbnail is decoded; faces prefer on-screen → decoded → known; the new layout replaces the old one in one go (old posters stay until faces are ready, at most 1.5 s; shown at once when nothing is on screen); read-ahead of the next zoom's likely faces (2 per group, ≤24, not cancelled by the next zoom, only resized images preloaded); ids the API does not return are remembered; no rebuild while the map is moving; posters already in place glide 260 ms to new anchors (`.is-settling .map-poster[data-placed]`), new ones appear in place; reduced motion respected.
- Review fixes: fly-in from the corner, waiting on posters that were off-screen, stale posters after a filter change, phone data use (read-ahead 72 → 24, no full-size decodes), duplicate decodes, cache trim in `finally`.
- Measured (local, warm, headless): blank posters 16–19 → 0, corner fly-ins 0, posters back after a zoom 2.5 s → 1.4 s, poster API calls 10 → 7, image downloads 218 → 80. Regression: qa-group 18, qa-m6 21, qa-m8 25, qa-m9 20.

## 2026-11-26 - Rename: festiva → 루크맵 / LukeMap

- User picked the name after several rounds (festiva clashes in search with Ford Festiva and Festiva resorts; `lookmap.vercel.app` was taken, so "Luke" as in the gospel). Korean pages say 루크맵, English and Chinese pages LukeMap; the wordmark is LukeMap ✳.
- Changed: page titles and the "| 브랜드" suffix (`brandName(locale)` in `src/lib/seo.ts`, `t("루크맵")` in the layout), og:site_name and og:title, WebSite JSON-LD (`name: "LukeMap"`, `alternateName: ["루크맵", "festiva"]`), breadcrumb root, home `<h1>`, header / home / footer wordmarks, OG image, account and auth-error eyebrows, admin heading, `.ics` file name and PRODID.
- Kept on purpose: cookie and storage names (`festiva-…`), the `x-festiva-locale` header, calendar UIDs (`…@festiva`, so re-downloads update instead of duplicating), the repo folder and type names.
- Address: planned `lukemap.vercel.app` (free; set in Vercel Domains, `NEXT_PUBLIC_SITE_URL`, old domain redirected) — done by the owner in the Vercel dashboard.
- Checks: `npm test` 76; `qa-brand.mjs` 10/10 (titles per language, og names, no visible "festiva", wordmark fits at 360 and 1366).

## 2026-11-26 - SEO check and mobile spacing

- SEO check (user: "xml 파일이랑 seo 점검해줘"). Found and fixed: `sitemap.xml` was not well-formed XML — 1,183 URLs carried a raw `&` (`?event=…&lang=ko`), Next.js writes sitemap URLs unescaped, so search engines could not read the file at all; `sitemapEntry()` in `src/lib/seo.ts` now escapes `&` (1,187 URLs parse on production). English titles lost "| festiva" because "Festivals" contains "festiva" (word check now). Region pages' `<h1>` said "대한민국"; every explorer page now has one `<h1>` equal to its title ("서울특별시의 축제와 행사"). Event meta descriptions lead with date and place before the source text (160 chars). Added `favicon.ico` (16/32/48, PNG-in-ICO from `icon.svg`) and `apple-icon.png`.
- Already fine: robots.txt, canonical + hreflang on every page, noindex for filtered/sorted/list/ended pages, Event + Breadcrumb + CollectionPage JSON-LD, crawlable list/pagination/region links, 404s, 308 for old event URLs, OG image.
- Left to the owner: Google Search Console / Naver Search Advisor registration (set `GOOGLE_SITE_VERIFICATION` / `NAVER_SITE_VERIFICATION` on Vercel, then submit the sitemap); a custom domain.
- Mobile spacing (user, with phone screenshots: the menu looks boxy; inputs and buttons are cramped). Plan `.omc/plans/mobile-spacing.md` (Antigravity login expired; user approved "역할별 두 줄").
  - `SelectChip`: sort / date / region show only the chosen value ("최신순 ▾", "12.01–12.31 ▾", "서울특별시 ▾") with the native picker laid over the chip, so a chip is as wide as its text (bare selects were as wide as their longest option and pushed 전국 off screen); blue when not the default.
  - Sheet controls: row 1 select chips (+ area / reset), row 2 quick chips, 12px apart, divider before the list; every chip 36px / 14px / 8px gap. The custom-date form opens only while picking and closes on apply; the applied range is the chip label and an option of its own, so "기간 선택" reopens it.
  - "지도보기 / 목록보기" is an outlined button. Date fields and buttons 44px, buttons half and half.
  - ≡ menu: list rows (48px, icon · label · value ›, hairlines): 나라 — 대한민국 ›, 행사 올리기, 관심 행사 (n), 로그인 / 내 계정 (`CountrySwitch variant="row"`, `SavedEventsLink variant="row"`, non-compact `AccountControl`).
- Checks: `npm test` 76; `qa-m9.mjs` 18/18, `qa-m6` 21, `qa-m7` 8, `qa-m8` 25 (menu selectors updated).

## 2026-11-26 - Phone check round 2: language on home only, themes, weekend strip, steadier posters

- User on the phone after the floating-top release: (1) posters seem to reload on zoom, (2) the language select follows everywhere — home only, (3) a horizontal "recommended/AD" strip above the list, (4) theme keywords such as "with kids", "weekend", "couples", (5) stronger list filters. Antigravity login had expired; the user chose "기획 없이 바로", so there is no plan file for this round.
- Bugs from the screenshots (released first, d653b71): the ≡ menu panel sat under the list sheet (the page is `isolation: isolate`, the sheet is portaled to `<body>`) — the panel is now portaled to `<body>` too; the "현재 지도 영역 ×" chip wrapped onto two lines.
- Language: `SiteTools` takes `language` (default off); `SiteChrome` turns it on for "/" only. Removed from the map menu, the desktop map tools, inner pages and the cluster / create / detail dialogs.
- Posters on zoom (`event-map-posters.tsx`): no page reload happens; clusters regroup at each zoom step and the group's face used to switch to an uncached event, so posters dropped to dots and came back. A group now keeps a face that is already on screen or already loaded; poster cache 4 → 15 min. First visits to an area still load posters once.
- Themes: `src/lib/event-themes.ts` (kids / date / tradition) — a theme matches any of its tags or any of its words in the title; `?theme=` works with or without a category, is ANDed with every other filter and makes the page noindex. Korean rows only carry genre tags, so the words matter there. Active events matched on 2026-11-26: KR kids 12 · date 98 · tradition 35 (of 769), FR 39 · 125 · 14 (of 395). "커플" has no data behind it; "데이트" is an editorial rule (musical, night, photo, painting + jazz/Christmas/lights words) — edit the table to tune it. No free-entry filter: there is no price field.
- Quick chips (`quick-chips.tsx`): 이번 주말 (toggles `when=weekend`) + the themes, above the filter row in the phone sheet and under the tag chips in the desktop panel. The phone heading shows "· 필터 N" (region, search, date, area, theme, tag) so a lowered sheet still says it is filtered; "초기화" clears the theme as well.
- Weekend strip (`featured-strip.tsx`): on the plain first page only (no region, search, filter or sort) the server also loads this weekend's events (soonest to end first) and keeps up to 10 with a poster; the phone list view shows them as a sideways strip (132×84 cards) between the filters and the list, hidden with fewer than 3. It is date-based, not paid placement — no AD slot was added because there are no advertisers.
- Checks: `npm test` 73; `qa-m8.mjs` 25/25 (phone 360×664 + desktop 1366), `qa-m7.mjs` 8/8, `qa-m6.mjs` 21/21.

## 2026-11-26 - Mobile: floating top and four-snap sheet

- User on a real phone (KakaoTalk in-app, 4 screenshots + a Naver Map reference): the top was a cluttered white block, the blue + far too prominent, the sheet would not go low enough, the settings button opened an empty screen. Planned by Antigravity (`.omc/plans/mobile-floating-top.md`), user chose "as planned".
- Top: one floating bar (back · search with the country in the placeholder · ≡ menu) and floating category chips over the map, no header band; logo removed on country pages; country switch and "＋ 행사 올리기" moved into the menu (with saved/account/language). List view turns the top into a white bar the sheet sits under. A single hidden opener serves the create dialog (menu and `?create=1`).
- Sheet: snaps [84, 188, half, full]; 84 = handle + heading (map ~70%), 188 = first event (default), full = list. Settings panel removed: custom dates open inline under the filters, "초기화" and "현재 지도 영역 ×" are chips in the filter row, leaving a selection/near-me is "× 전체" in the heading, visit counter at the list end. Bottom padding ≥18px against in-app bars.
- Review: menu moved out of the search form (its account dialog has forms; submit would have bubbled into search); date cancel restores the applied dates; applying also settles the search box; list-view top takes touches; hidden h1 on phones.
- Checks: `npm test` 71; `qa-m6.mjs` 21/21 at 360×664; regression split 79, nearby 33, tags 21, category 16, home 13 (QA selectors moved to the new structure).

## 2026-11-25 - Mobile overhaul review fixes

- Review of stages 1–5: no high findings. Fixed: "search this area" hidden behind a notice only on phones (desktop unchanged); home placeholder hidden when the map shows its own error; phone credits state reset when the map is recreated; collapsed-sheet preview shows the load error with retry instead of "nothing found". Kept on purpose: the globe placeholder on desktop too (the blank first load was a flow-review finding). Known: filters/date/area indicators are only visible once the sheet is raised.
- Checks: `npm test` 71; qa-m5 10, qa-m4 13, qa-m2 10, split 79, nearby 33, group 18 (one timeout, passed on rerun), tags 21.

## 2026-11-25 - Mobile overhaul, stage 5: detail and sizes

- Phones: the event detail fills the screen with a sticky 52px top bar (language left, 44×44 close right) so nothing floats over the poster; poster ≤42dvh, title 22px, body 15px, captions 12px, every action ≥44px tall; list metadata no smaller than 12px. PC detail unchanged.
- Checks: `qa-m5.mjs` 10/10 (full screen, close 44×44 in the bar, poster below the bar, no text <12px, actions ≥44px, bar sticks while scrolling, close works, PC centred); regression split 79, search/actions 23, nearby 33.

## 2026-11-25 - Mobile overhaul, stage 4: home

- Phones: wordmark top-left and tools top-right (they used to collide with the coordinates at the bottom); the globe sits between the top bar and a bottom dock with a one-line intro, one-tap country buttons with event counts (대한민국 806 · 대만 3 · 프랑스 401) plus "다른 나라 요청", and a labelled "＋ 행사 올리기"; coordinates, zoom, the select and the bare + are hidden. All sizes: a light globe placeholder ("지도 불러오는 중…") until the map is ready, instead of a blank page. The request dialog returns focus to whichever control opened it. PC layout otherwise unchanged.
- Checks: `qa-m4.mjs` 13/13 (placeholder then globe, no overlaps, one screen without scroll, shortcuts and counts, request dialog, France shortcut, PC dock hidden and select kept); regression split 79, nearby 33, polish 17.

## 2026-11-25 - Mobile overhaul, stage 3: sheet

- Category chips moved to a fixed row under the search (header area 144px + safe area). The collapsed sheet (172px) shows the heading with map/list and a compact first event (48×64 thumb, one-line title, date), tappable; filters (sort/date/region/settings) and tag chips moved into the sheet body as a sideways-scrolling row so labels are never cut ("최신 등록순"). Nearby/selection bar no longer repeats the heading label.
- Checks: 360×664 tour (no overlaps except header containment); regression split 79, nearby 33, tags 21, category 16, header/search 10 (QA selectors moved to the new places: chips on top, tags/settings after opening the sheet).

## 2026-11-25 - Mobile overhaul, stage 2: header, menu, search

- Phone header slimmed to 48px: ← · wordmark · country · + (40px circle) · ≡ menu (`MobileMenu`: saved, account, language — moved out of the sheet settings). Always-visible search row (52px, 16px input, × clears) under the header; the settings panel keeps only custom dates and reset/apply. `--atlas-mobile-header-height` (100px + safe area) is set on :root so the portalled sheet's top follows it.
- Checks: `qa-m2.mjs` 10/10 (search visible and applies, × clears, menu opens/closes inside the screen, settings without search/tools, no horizontal scroll); regression split 79, nearby 33, tags 22, category 16.

## 2026-11-25 - Mobile overhaul, stage 1: map slots

- User: "모바일이 엉망이야" (Galaxy, KakaoTalk in-app, ~360×664; credits expanded over the map, two pills stacked over clusters). Planned by Antigravity (`.omc/plans/mobile-overhaul.md`, 5 stages), user chose "stage by stage to the end".
- Stage 1: basemap credits on phones are our own ⓘ button (MapLibre's compact control re-opened in in-app browsers); zoom buttons and the whole-globe button hidden on phones; "near me" moved bottom-right above the sheet; "search this area" and notices share the top-centre slot (never both); the floating map/list pill moved into the sheet heading; map buttons step aside while the sheet is tall; "search this area" cleared after near-me flies. Collapsed sheet heights 154/190 px for the taller heading.
- Checks: 360×664 tour (no unexpected overlaps); regression split 79, nearby 33, group 18, tags 22, category 16; `npm test` 71.

## 2026-11-25 - Flow/design review and quick polish

- Screenshot tour of production (PC 1366 and mobile 390): home, country, list, detail, settings, empty search, saved, my events, create, Taiwan, English. Findings: home explains nothing and stays blank until the globe draws (~8 s first visit, ~2 s after), France hidden behind the globe, visit counter overlapping the wordmark on phones; mobile search behind the settings icon; empty results with no way out; the add button an unlabelled "+"; inconsistent navigation between map and /me pages; detail actions crowding the description; region chips cut off; coordinate readout covering the mobile view switch; English/Taiwan region chip languages mixed.
- Quick polish (user chose the recommended batch; planning skipped as small fixes): detail actions spaced from the description and the official link first as a filled pill; region chips fade at the edge; coordinate readout hidden on country maps (kept on the home globe); home add button labelled "행사 올리기" (circle ≤480px, class-based, no :has()); empty results offer "검색·필터 지우기" (desktop link, mobile sheet button); fixed visit counter hidden on phones.
- Checks: `npm test` 71; local production-build QA (`qa-polish2.mjs`) 17/17; regression split 79, group 18, nearby 33, search/actions 23, tags 22 (the QA browser now uses SwiftShader: hardware WebGL in headless Chrome stalled on this machine). Review: no blocking findings; applied class instead of :has(), narrower fade without padding, margin specificity.
- Next from the review: home redesign (one-line intro, loading state, country shortcuts incl. Paris, today/this weekend), mobile search box, consistent navigation, region chip languages.

## 2026-11-25 - Near me

- Planned by Antigravity (`.omc/plans/nearby.md`), user chose "as planned". Map control `data-locate-me` (country pages; globe reset icon changed from ◎ to a globe), geolocation only on tap (phones GPS then network fallback, desktop network), blue dot + accuracy circle under event markers, fly by accuracy, nearest events from the current map points within 10/30/50 km through the selection list (desktop panel and mobile sheet, distance per row). Region pages, area searches and shared event links hand the position over (module memory, 10 s, cleared by timer) to the whole-country view; another supported country gets a "go to that map" notice; unsupported places a notice. `Permissions-Policy: geolocation=(self)`. Position never stored, put in a URL or sent.
- Checks: `npm test` 71; local production-build QA (`qa-nearby.mjs`, emulated position) 33/33 — header, list with sorted distances, filters kept, denied/approximate/rough/unsupported notices, France→Korea hand-off, region/area/event-link widening, late answer after switching to France does nothing, mobile sheet, no lat/lng in any request, home globe without the button. Regression: split 79, basemap 19, group 18, search/actions 23, tags 22, polish 10.
- Review: no leak; fixed late answers acting on a newer page (callbacks through refs, pending answers dropped when the view changes), shared event links searching one point, notices now translate on render. Known limit: bounding-box country detection.

## 2026-11-25 - Wider search, directions and calendar

- From the feature audit (search missed tags/descriptions: 뮤지컬 13 vs 70 tagged, 무료 0; no directions or calendar). Planned by Antigravity (`.omc/plans/search-and-actions.md`; the first ask returned empty and was re-asked), user chose "as planned".
- Search: `src/lib/event-search.ts`, one PostgREST `or` per word (AND across ≤4 words): title/region/venue/address, tag or category by exact label in ko/en/zh (reverse index from TAG_LABELS + messages; "기타" excluded), description only for CJK ≥2 / Latin ≥4 chars, 무료/free/免費 also 'gratuit'. Unsafe and control characters stripped after NFKC; multi-word labels matched as whole words.
- Detail: `src/lib/event-actions.ts` + `EventDetailActions` under the facts. Directions by coordinates — Korea Naver/Kakao/Google (Naver `p/directions/-/lng,lat,name,,/-/transit` checked in a browser: desktop fills the destination, mobile hands it to Naver's route search), elsewhere Google. Calendar: Google link + .ics (RFC 5545, VALUE=DATE, exclusive end, 75-octet folding); ≤7 remaining days → that range, longer → one picked day; none when undated/ended/cancelled/postponed.
- Checks: `npm test` 66; local production-build QA (`qa-search-actions.mjs`) 24/24 — 뮤지컬 72 ≥ 70 tagged, musical/音樂劇 same, 무료 221 (kr) / 238 (fr), 서울 뮤지컬 40, art in Paris 62 of 401, special chars safe, noindex kept, three Korean links, Google-only abroad, .ics download, day picker, mobile 40px buttons. Regression: split 79, tags 22, group 18, France 27, category 16. Review: no blocking findings; fixed control characters, whole-word phrases, extra spaces, stray CR in .ics, malformed dates, longer blob lifetime, keyed actions per event.
- Known limit: the .ics download may do nothing inside some in-app browsers (KakaoTalk/Instagram webviews); Google Calendar works there.

## 2026-11-25 - Polish: all-regions label, basemap retry

- The first region chip / mobile region option reads "전국" for Korea and "전체" for Paris and Taiwan.
- Basemap: after falling back to the globe, it retries on `online` or on a map move once 30s/60s/120s have passed (3 in a row; a loaded tile resets the count; the home globe only past the attach zoom). Planning skipped as small fixes.
- Local production-build QA: `qa-polish.mjs` 10/10 (labels on desktop/mobile for kr/fr/tw; blocked tiles fall back, `online` re-attaches, a move within the backoff does not); move after 31s retries (zoom button 3/3; a drag-based version passed only intermittently — the headless drag sometimes produced no move). Regression: basemap 19, split 79, group 18, France 27, tags 22. Review: no blocking findings; retry count now resets on success.

## 2026-11-25 - Desktop map groups fill the list panel

- Planned by Antigravity (`.omc/plans/desktop-cluster-list.md`), user chose "as planned". On desktop, a cluster circle, grouped poster or the hover popup's "전체 N개 보기" now replaces the left list with that group (map order, 24 per page, client pager, URL unchanged) instead of opening EventClusterDialog; "전체 목록" restores the list; a folded panel opens; sort is locked while a group is shown; map moves and "지도에서 보기" keep it, filter changes clear it. Single points still open the detail. Mobile sheet and the home globe modal unchanged.
- `EventMap.onSelectGroup` (groups only; mobile `onSelectEvents` keeps priority), `useGroupEvents` (reuses list rows, fetches the rest from `/api/map-posters`, aborts older requests; page and rows are keyed to the selection so a new group never shows the previous page or rows for a frame), empty notice, focus moves to the list on clear/page.
- Local production-build QA (scratchpad `qa-group.mjs`) 18/18: Paris grouped poster (3), Korea Seoul cluster (512 events, 22 pages, page 2 loads other rows), clear, fold, category change, single poster. Regression: split 79, category 16 (one timing flake, 3/3 on rerun), France 27, tags 22, posters 23 (cards check now looks at the group list's w=192 thumbs). `npm test` 54. Review: no blocking findings; one-frame page/rows glitch, empty notice, focus and stale highlight fixed.

## 2026-11-25 - HTML entities in imported text

- Live data had raw entities in 10 published rows: culture info `&times;`, `&eacute;`, `&Eacute;`, `&laquo;`, `&raquo;`, `&ndash;` (decoder only knew a dozen names, case-insensitively) and Paris `&#58;` (listing double-encodes; Paris decoded once).
- New `scripts/html-entities.mjs`: full Latin-1 named set plus common typographic ones, case-sensitive (only amp/lt/gt/quot/nbsp also in all caps), `Object.hasOwn` lookup, repeated rounds, no NUL/surrogates. Culture info re-exports it; Paris decodes descriptions, titles and venue names with 2 rounds.
- Paris dry run `--sql`: 464 upserts, no entity left. Existing rows fixed in SQL with the exact 7 entities found (checked list first), 0 remaining; `/korea?q=김소현` shows "김소현×손준호". `npm test` 54.

## 2026-11-25 - Tag filter

- User asked whether the tag filter existed: tags were stored with the category filter but had no UI. Planned by Antigravity (`.omc/plans/tag-filter.md`), user chose "as planned"; deviation: no GIN index (~1,250 events).
- `src/lib/event-tags.ts` (labels, `isEventTag`, `selectVisibleTags`, `countTags`), `TagChips`, `DiscoveryFilters.tag` (needs a category; `.contains("tags", [tag])` on list and markers), chip counts from `listEventMapPoints({ withTags: true })` without the tag (reused as the marker query when no tag is set; tags stripped before reaching the client), 25 translations, mobile lowest snap 144→180px with the row.
- Checks: `npm test` 54; local production build QA (scratchpad `qa-tags.mjs`) 22/22 — Korea performance chips 콘서트·연극·뮤지컬·무용·국악, musical 70 of 555, region keeps tag, category change drops it, Korea exhibition no row, Paris exhibition 8 chips, invalid tags ignored, noindex + canonical, mobile row inside the lowest sheet and below the view switch, reset keeps tag; sheet 144→180→144 when the row appears/disappears. Regression: split 79, category 16, France 27.
- Review: no blocking findings; fixed a mount-time snap warning.
- Noticed: a culture-info title shows a raw `&times;` ("김소현&times;손준호") — `decodeEntities` lacks named entities beyond the basic ones.

## 2026-11-25 - TourAPI thumbnails checked, Taiwan poster reduced

- TourAPI `firstimage2` is a 300x200 copy squashed out of the poster's aspect ratio (PNG ones still 98-137KB), and all 43 active TourAPI images are KOGL Type 3, so TourAPI stays original.
- Taiwan "Pingtung Luoshanfeng Art Festival" official image is 8000x6000 / 14.7MB, past Vercel's optimizer limit, and the only image in the feed. User chose a reduced copy on this site (OGDL-1.0 allows modification): `public/assets/posters/Event_A15010000H_081870.jpg` (1200x900, 119KB), `localPoster` in `data/taiwan-events.json`, import validates path/JPEG/size.
- Migration `202611250001_taiwan_local_poster.sql` lets the taiwan_tourism branch also accept `/assets/posters/Event_<id>.jpg`; tested in a rolled-back transaction (live constraint equals 202611240004, local path accepted, traversal and other sources rejected).
- Deployed (6472995), confirmed the copy and its w=192 webp (3KB) live, then applied the migration and switched the row's `source_image_url` in one transaction. `/taiwan` now references the local thumb and no longer the 14.7MB URL; `/images/events/1a857158-…` redirects to the 119KB copy.
- Also: `/me/saved` sign-in button capped at 320px and centred (was full page width); checked at 1905px and 390px on production (6c58924).
- `isResizablePoster` accepts that path; `images.localPatterns` allows only `/assets/posters/**` without a query (other local paths 400). `/images/events/[id]` resolves the local path against the request URL.

## 2026-11-25 - Lighter posters

- Measured originals: culture.go.kr 35KB-1.3MB (up to 1190x1684), cdn.paris.fr 350KB-1MB (1200x750, no smaller variant on the CDN), tong.visitkorea.or.kr 28-507KB, while list thumbnails are 84x112 and markers 48x48.
- Planned by Antigravity (`.omc/plans/poster-images.md`). User chose "public images only, TourAPI stays original" (KOGL Type 3 forbids alteration); the user-upload thumbnail part (DB/RLS/action changes) is deferred.
- `next.config.ts` images: remotePatterns from `src/lib/poster-hosts.ts` (culture.go.kr, cdn.paris.fr, **.gov.tw, **.taiwan.net.tw), webp only, quality 70, widths 192/384, 31-day cache. `posterSrc()` (getImageProps) gives list rows and map markers the same w=192 URL and cards w=384; the detail dialog keeps the original. List/card images and map markers retry once with the original on failure (markers hide after that), including failures before hydration (ref check).
- Local QA on a production build (scratchpad `qa-posters.mjs`, all pass): list thumbs webp, median 4-7KB, max 13KB; Paris first screen 37 images 138KB in total; cards max 12KB; TourAPI rows still original; fallback works when `/_next/image` returns 500. Regression: `qa-split` 79, `qa-category` 16, `qa-france` 27; `npm test` 52.
- Production (commit 6d8913b): same QA passes on world-map-imtc.vercel.app; `/_next/image` responses carry `max-age=2678400` and the second request is `x-vercel-cache: HIT`. Exceptions: animated GIF posters from culture.go.kr pass through as GIF (34KB sample); one Taiwan image (taiwan.net.tw `6ef2531f-….jpg`, 14.7MB source) is returned unresized, presumably over Vercel's source-size limit — it was just as heavy before; fix by replacing that curated image.
- Remaining weight: TourAPI originals (13 images ~2MB on the festival filter). A follow-up could use TourAPI's own smaller `firstimage2` (provider thumbnail, not an alteration).

## 2026-11-24 - Sync secrets registered

- User registered the five GitHub secrets (TOUR_API_SERVICE_KEY, NEXT_PUBLIC_SUPABASE_URL, NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY, SUPABASE_IMPORT_PROJECT_REF, SUPABASE_IMPORT_SERVICE_KEY).
- Dry runs on GitHub: TourAPI 59 usable, Paris 406 usable, culture info first stopped on its repeat check (the listing's pages are not in a stable order) — fixed by fetching it in one page (commit "Fetch the culture listing in one page"), then 800 usable.
- No apply run yet: user chose to let the Monday schedule write (TourAPI 01:00 KST, culture info 02:00 KST, Paris 11:00 KST). Check those runs and the event counts afterwards.

## 2026-11-24 - Category filter (category + tags)

- Korea grew to ~830 events; user asked for a category filter. Planned by Antigravity (`.omc/plans/category-filter.md`); user chose to store category + finer tags. Deviations: backfill by re-running the imports with `--sql` (GitHub secrets not set), mobile chips inside the sheet header.
- Migrations `202611240005` (category, tags, index, festival backfill) and `202611240006` (per-element tag check via `valid_event_tags`), both tested in rolled-back transactions, then applied. Paris and culture rows re-upserted with categories: culture 574 performance / 212 exhibition / 1 festival; Paris 236 exhibition / 145 festival / 25 other; TourAPI 111 and Taiwan 6 festival.
- App: `?category=` in DiscoveryFilters (list + map, noindex), CategoryChips on desktop and mobile, row label, event form category select (validation default other; stale pages keep the saved category). Import scripts write category/tags; SQL generators quote arrays.
- Review fixes: festival import writes category, per-element tag check (no NULL/comma/double hyphen), mobile reset keeps the chip category, stale clients cannot reset category.
- QA: category 16 PASS (desktop/mobile filter, region link keeps it, clear, empty state, invalid fallback, noindex), split 79, France 27, Korea culture 11, country requests 34; unit tests 50.

## 2026-11-24 - Korean culture data (한눈에보는문화정보)

- Korea had 43 active events (TourAPI festivals only). User applied for data.go.kr 15138937; the "unregistered key" errors were ours: the stored key is already URL-encoded and was encoded twice.
- Planned by Antigravity (`.omc/plans/korea-cultureinfo.md`); user widened it to performances ≤90 days. `scripts/import-cultureinfo.mjs` + `cultureinfo-lib.mjs` (tested), migration `202611240004` (kcisa_culture owner-check branch, applied after a rolled-back test with all rows), weekly `cultureinfo-sync.yml`, CSP `www.culture.go.kr`, modal source/license label and no empty description block.
- Measured: 1,032 listed → 786 published (Seoul 390+, all 16 provinces under the TourAPI names). Korea now shows ~830 active events.
- Review fixes before shipping: the TourAPI duplicate filter kept duplicates (`!skip()` is true) — fixed, 2 rows hidden; tag stripping after decoding deleted `<title>` parts of titles — XML decoded once, only real tags stripped, then entities; key encoded exactly once whatever form it is stored in; CDATA unwrapped; padded dates; refuse a listing that repeats items; short titles cannot match by containment; the `--sql` output also hides rows that left.
- QA: Korea culture 11 PASS, split 79, France 27, basemap 19, country requests 34; unit tests 48.

## 2026-11-24 - Country requests

- Instead of adding every country, visitors can request one: home select → “+ 다른 나라 요청하기…” → searchable dialog of ~246 unsupported ISO countries. Planned by Antigravity (`.omc/plans/country-requests.md`), approved; deviation: local/preview never write (shared production DB).
- `country_requests` (visitor hash + ISO code, one vote each), `record_country_request` (analytics write key) and `country_request_summary` (admin only) RPCs; migration tested in a rolled-back transaction, then applied. `/admin` shows the ranking.
- Review fixes (migration `202611240003`, applied): requests use their own cookie and hash prefix (not joinable to analytics); a daily-rotating keyed network hash caps new requests at 20 per network per day so dropping cookies cannot stuff the ranking; anon EXECUTE on the summary revoked; a full throttle map evicts its oldest entry; particle-free duplicate message; search matches the name in any UI language with cached `Intl.DisplayNames`.
- QA: 34 PASS (desktop + mobile dialog, no navigation, focus return, Taiwan navigation still works, API 403/400 guards); unit tests 42 PASS.

## 2026-11-24 - France (Paris) as a third country

- Researched event open data for Japan, Hong Kong/Singapore, Thailand and Paris; only Paris "Que faire à Paris" (ODbL, no key, coordinates, images, photo credits) was ready. Planned by Antigravity (`.omc/plans/france.md`), approved as-is.
- `countries.ts` is now the single country list (`iso`, `COUNTRY_CODES`, `COUNTRY_PATHS`, `countryByPath`); kr|tw hardcodes in the repository filter, sitemap, SEO, analytics, actions, admin, geocode, globe, site chrome and event form follow it.
- Migration `202611240001_france_events.sql` (applied to the live DB): `fr` country/location checks, `source_image_credit`, `paris_qfap` branch of `events_source_owner_check`, analytics path/country checks. Tested first in a rolled-back transaction with all rows.
- `scripts/import-paris.mjs` (dry run / `--sql` / `--apply`) + weekly `paris-sync.yml`. Selection measured on live data: 2,960 upcoming → 406 (festivals 151, exhibitions ~240, fairs ~25; plain concerts/plays and workshops left out). First load applied through the Management API.
- `/france`: Paris arrondissement chips, French text marked `lang="fr"`, photo credit under the modal poster, ODbL source line and list footer notice, CSP `img-src` + `https://cdn.paris.fr`, France boundary (Natural Earth 50m, metropolitan) for the globe.
- Review fixes: the event form offered France but validation only allowed kr|tw (now `COUNTRY_CODES`); listing dates are UTC calendar days (end 23:59Z), so Paris-time conversion had pushed 135 end dates a day late — now the UTC date, live rows re-upserted; sync retirements use `hidden` (revived when the event returns; admin `deleted` stays), never retire rows whose image check failed, and refuse to write if under 70% of published rows survive; NUL/surrogate/out-of-range entities dropped; missing dates skipped instead of crashing; image check fetches one byte with 4 workers; workflow `concurrency` group.
- QA: France 27 PASS (list/map/modal/credit/region filter/no CSP issues/home select → /france/mobile/sitemap/no site header), split-layout 79 PASS, basemap 19 PASS.

## 2026-11-24 - Detailed basemap (OpenFreeMap)

- User: zooming past country level showed nothing and no place names. Options compared (Google/Naver/Kakao rewrite vs MapLibre + vector tiles); user chose free OpenFreeMap. Planned by Antigravity (`.omc/plans/basemap.md`), approved as-is.
- `src/lib/map-style.ts`: light OpenMapTiles-schema style (water, landcover/park, waterways, buildings z14+, state/country boundaries, roads with casing, place/water/road labels), labels per UI locale, Hangul/CJK via `localIdeographFontFamily`.
- `event-map.tsx`: basemap inserted under the grid and event layers; world.json land, grid and background fade out over z4→5. Home globe attaches it only at z ≥ 3.5. Source errors before any tile (or 3 errors) remove it and restore the globe. Attribution bottom-right, collapsed ⓘ on mobile. Picker map unchanged.
- CSP `connect-src` + `https://tiles.openfreemap.org` (TileJSON, tiles, glyphs all on that origin; checked the live TileJSON).
- Review fixes: basemap layers get `minzoom` 4 (opacity 0 still downloads tiles, so a zoomed-out globe fetched them after the first zoom-in); the home globe's country fill fades to 0.08 over the basemap (still the click target); non-basemap map errors are logged again (an error listener silences MapLibre's console output); the tile error count resets on each loaded tile; the grid is not recomputed while hidden; picker attribution colour and CJK font option left as before.
- QA: home makes 0 tile requests until zoom and none again after ◎ back to the globe, /korea loads tiles + glyphs with no CSP violations, Korean and English labels checked on screenshots, blocked tile server falls back to the globe without the error screen, mobile attribution clears the sheet; split-layout regression 79 PASS.

## 2026-11-24 - Serve from Seoul

- `/korea` took ~1.1s to first byte: `x-vercel-id: icn1::iad1` showed pages rendered in Washington DC while Supabase is in Seoul (`ap-northeast-2`), so every auth/list/region/map query crossed the Pacific.
- `vercel.json` now pins functions to `icn1`. Region chips no longer prefetch every region page on load (~15 background RSC requests).

## 2026-11-24 - Map-app style controls and list

- User found the inputs too big and shared a map-app screenshot as the target (high contrast, clearly separated). Followed its layout cues, not its branding.
- Desktop panel top 322px → 162px: country select moved into the header row (32px), one prominent search box (46px, 2px accent border), date/sort as 34px pills, region chips moved onto the map as floating white pills with shadow (active = solid accent).
- List rows are flat: no card boxes, divider lines, title first in the accent colour at 16px bold, date `#222`, place/region `#767676`. Selected row gets an accent bar.
- Neutral greys replace the blue-greys. Mobile sheet filters 44px → 36px pills; sheet rows use the same divider style.
- QA: split-layout script 79 PASS (adds custom-date form placement and first region chip visible).

## 2026-11-24 - Contrast pass

- The design read too pale (secondary text `#7890af` ≈ 3.3:1, borders `#e5ecf5`, land barely different from sea). User chose to apply all six ideas.
- Secondary text `#52657f` (≈ 5.9:1) at 12px, titles `#0f1f3a`; borders `#d3dce8`/`#c4d1e3`; gray list panel with white cards and an edge shadow.
- One accent `#1f5fd1`: active region chip, selected row and "이 지역에서 검색" are solid blue with white text. Status badges more saturated.
- Map: land `#d9e6f7` (opaque) with `#5d8bd0` outline, grid opacity 0.38 → 0.22 (also applies to the home globe). Site tools, zoom controls and coordinates get a white background and shadow.
- QA: split-layout script 75 PASS; screenshots checked on desktop, mobile list and home globe.

## 2026-11-24 - Desktop split: list left, map right

- Planned by Antigravity (`.omc/plans/desktop-split.md`), approved as-is.
- Desktop (>700px) explorer is now a left list panel (`clamp(340px, 30vw, 400px)`, EventListItem rows, search/date/sort/regions/total, pagination) beside the map. The panel collapses via a toggle on its border; MapLibre's ResizeObserver resizes the map.
- Removed the desktop map|list toggle and the map-less desktop list page; `?view=list` still opens (same split) and keeps its mobile meaning. SiteTools no longer carries the poster-panel toggle.
- PC now has "이 지역에서 검색" after a user drag/zoom (`?bounds=`), cleared with the summary chip. Row hover ↔ map poster highlight both ways.
- Mobile path unchanged (bottom sheet, floating 목록보기). URL/SEO rules unchanged.
- Review fixes: desktop and mobile share one tree shape so the map is not remounted when the viewport check flips to mobile after hydration; on a phone the server-rendered split shows only the map; `fitToPoints` no longer depends on `bounds`, so a region-page bounds search keeps the user's viewport; desktop links no longer carry `view=list`; removed CSS for the old floating poster panel.
- QA: headless Chrome at 1280/900/390 — layout, independent list scroll, collapse + map resize, search-area only after a user drag, bounds round-trip, `?view=list&sort=ending`, /taiwan, region page, mobile list switch, mobile SSR (no JS) map-only, mobile map created once, region bounds search keeps viewport — 75 PASS.

## 2026-11-23 - List view (map ↔ list)

- Planned by Antigravity (`.omc/plans/list-view.md`), phase 1 only. The optional sort indexes were skipped (117 published events), so there is no DB change.
- `?view=list` is a client switch (`history.replaceState`), so the map is not reloaded. `?sort=soon|ending` is a server sort in `listEvents` that also hides ended events. Both are kept in pagination, region and filter links, excluded from canonical URLs, and make the page noindex.
- Mobile: a floating `목록보기/지도보기` button is portalled to `<body>` next to the react-modal-sheet portal and rides above the sheet using `--mobile-sheet-height`. Sheet snap 3 is the list view, and view and snap stay in sync both ways. The sheet heading shows the total and a sort select. Rows use the shared `EventListItem`. "이 지역에서 검색" moved up so it clears the button.
- Desktop: a `지도 | 목록` toggle on the map; list mode is a separate scrolling layout (search, date, sort, region links, total, 2/1-column rows, page N/M).
- `EventListItem` shows the progress badge (`eventBadge`, using the country's local date), save, and "지도에서 보기". The event modal and desktop cards get the same action. `EventMap.focusTarget` flies to the event once the map has loaded, including after a remount.
- Verification: typecheck, 40/40 unit tests (new `list-view.test.mjs`: badge boundaries, sort/view parsing, URL params) and production build passed. Headless Chrome on a local production server: 32 list-view checks, covering toggle and URL, the list layout without a map, badges and actions, region and pagination links keeping view and sort, end-date and start-date ordering, ended events hidden, modal "지도에서 보기" returning to the map, direct URL restore, English labels, 1-column under 1024px, the mobile floating button above the sheet and at the bottom in list mode, 44px row actions, rows fitting 390px (a grid `min-width` bug was found and fixed), and no overflow or page errors. Saved-events QA re-ran 21/21. Local builds are always noindex, so default-page indexability is to be checked on production.
- Review fixes (separate code-review pass, no blockers): a used map focus target is cleared on filter or region changes and when leaving the map, so a region fit is no longer overridden by an old "show on map". Opening the mobile filter panel expands the sheet without switching to the list view. The view now follows `useSearchParams()` instead of the server prop, so back/forward keep the URL and the view in sync (checked in the browser). The PC map shows the sort select while a date sort is active so it can be undone. The badge suppresses a hydration warning that could occur around local midnight. Accepted for phase 1: events with no end date sort last under "종료 임박순", and map markers are not filtered by the date sort.

## 2026-11-23 - Saved events are members only

- User decision: saving requires a Google login, so a guest's list can no longer be stranded in one browser. Applied the change directly, without an Antigravity plan, as a narrowing of the feature just shipped.
- `202611230002_saved_events_members_only.sql`: the insert policy also requires a non-anonymous JWT (`is_anonymous`); any anonymous rows are deleted (there were none); `complete_event_account_handoff` is restored to its 202611100005 definition. The live function hash matches the original again.
- App: the save action rejects anonymous and signed-out users. The layout and `/me/saved` query only for members. A signed-out bookmark click opens the existing Google login dialog with a saving-specific message and returns to the same page. `/me/saved` shows a login prompt instead of a list. Saving never creates an anonymous session now. The account dialog stops Escape and clicks from reaching a parent event modal.
- Verification: typecheck, 38/38 unit tests and production build passed. Rollback-only `saved-events.test.sql` (rewritten) and `auth-handoff.test.sql` passed on the live DB, with no fixtures left. Headless Chrome, signed out, 21/21 checks: login dialog from card, modal and mobile list; Escape closes only the login dialog; copied link format; English prompt; mobile fit and overflow; zero anonymous sign-in attempts. Saving while actually signed in with Google was not automated, because that needs a real Google account.

## 2026-11-23 - Saved events and sharing

- Planned by Antigravity (`.omc/plans/saved-events.md`); analytics events (`event_save`/`event_share`) deferred to a later phase so the live analytics schema stays untouched.
- `202611230001_saved_events.sql`: `saved_events(visitor_id, event_id)` with own-row RLS, insert allowed only for published events, a 200-per-visitor trigger, and `complete_event_account_handoff` extended to merge a guest's saved events into an existing Google account (newest first, capped at 200). First-time Google linking keeps the same user ID, so no merge is needed there.
- Layout reads saved IDs only when a session already exists; read-only browsing still creates no anonymous visitor. `SavedEventsProvider` keeps card, mobile list, modal and the site-tools badge in sync, with optimistic toggle and rollback. The toast renders inside the top-most modal dialog so it stays visible and announced.
- `/me/saved` (noindex, covered by robots `/me/`): active vs ended sections, bulk clear for ended, count-only notice and bulk clear for events no longer public. Links from site tools, header and account dialog. Mobile masthead unchanged.
- Modal share button: Web Share API when present, otherwise clipboard, otherwise a selectable link field. Link format `/<country>?event=ID&lang=<locale>`.
- Review fixes (separate code-review pass, verdict approve): the handoff takes the saved-events lock before counting and runs the merge in its own sub-block so it can never fail the event transfer; re-saving at the limit is a no-op; the save action no longer signs in anonymously from the server; server refreshes keep the optimistic value of in-flight toggles; the toast moves back to `<body>` when its dialog closes.
- Applied `202611230001_saved_events.sql` to the live project through the Management API, after confirming the live `complete_event_account_handoff` matched `202611100005` exactly. New rollback-only `scripts/saved-events.test.sql` passed on the live database: own-row RLS, published-only inserts, duplicate no-op, 200 limit, guest-to-Google merge (dedupe, cap, source rows removed, return value unchanged) and privileges. Existing `auth-handoff.test.sql` passed again. No fixtures remain (checked afterwards).
- Verification: typecheck, 38/38 unit tests (new `saved-events.test.mjs`) and production build passed. Headless Chrome on a local production server with Supabase anonymous sign-in blocked (no live writes): 20/20 checks, covering button placement (desktop card, 44px mobile list button), optimistic state and rollback, error toast above the modal, copied link format, English labels, mobile masthead unchanged, no horizontal overflow and no page errors. A real save and `/me/saved` with data were not exercised in the browser, because that would create a live anonymous user. The database side is covered by the SQL test.

## 2026-11-23 - Docs synced with code; TourAPI sync blocked on secrets

- README still described several features as missing after the 11/18-20 work. Corrected: AI poster extraction (`/api/extract-poster`, optional `ANTHROPIC_API_KEY`), the `/admin` panel (`ADMIN_USER_ID` plus `app_metadata.role = "admin"`, otherwise 404), the weekly TourAPI GitHub Actions sync, the weekly 90-day analytics purge (Vercel Cron, `CRON_SECRET`) and the live deployment at `world-map-imtc.vercel.app`.
- The scheduled `TourAPI Sync` run on 2026-11-22 failed with `TOUR_API_SERVICE_KEY is missing`: the repository has no Actions secrets. All five secrets listed in README must be added; a manual dry-run needs only `TOUR_API_SERVICE_KEY`. Not yet verified that the Vercel production environment has `ANTHROPIC_API_KEY`, `CRON_SECRET` and `ADMIN_USER_ID`. Live `/`, `/korea`, `/taiwan`, `/sitemap.xml` and `/api/traffic` returned 200; `/admin` returned 404 for an anonymous request, which is the expected response.
- Verification: typecheck passed and 35/35 unit tests passed. Docs-only change.

## 2026-11-20 - Merged PRs, Antigravity/Claude workflow, globe click restored

- Merged PR #2 (UI/ops, MIRA-10) then PR #1 (country switch, discovery filters, mobile sheet) after resolving four conflicts on the PR #1 branch (`d2941ec`). Work now happens on `main` only; Multica and the third-party project subagents were removed (`d13f676`, `d89537f`). `CLAUDE.md` records the split: Antigravity plans via `omc ask`, Claude implements.
- Restored click-to-zoom on the home globe for Korea and Taiwan; the feature was lost in the globe.gl → MapLibre rewrite (`f418049`). Hover highlight and tooltip on desktop; event circles inside either country also navigate there on the home globe.

## 2026-11-18 ~ 2026-11-19 - Operations hardening (Multica agent runs)

- Added a design-token UI pass with map-list highlighting (`bea8475`), the weekly TourAPI GitHub Actions sync (`df4d1d3`), error tracking with a global boundary and `/api/log-error` (`675b9a7`), AI poster extraction (`e26614d`, `d48f916`), the `/admin` moderation panel (`3b90301`), security headers/CSP (`2576cef`), an LRU geocode cache, analytics retention and a weekly cleanup cron (`8e1df68`).
- Follow-up fixes: CSP for OSM tiles, the MapLibre worker and posters (`b707d03`); poster-extraction body cap, origin check, rate limit and upstream timeout (`c6bd05d`); an admin check matching RLS (`08ae785`); purge null guard and scheduled TourAPI apply (`0c13911`); atlas/mobile UI fixes (`38c51bd`).

## 2026-11-11 - Verified user deployment and registered production OAuth callback

- User reported pushing the repository and deploying `https://world-map-imtc.vercel.app/`. Direct HTTP verification (web browsing tool could not open the host) returned 200 for home/Korea/Taiwan/robots/sitemap/traffic. Public HTML has correct production canonicals, Google-ready flag and no noindex; robots allows public crawling and points at production sitemap (98 entries, no localhost URLs). Public traffic API returns only the intended three totals.
- Live Supabase Auth still used the local Site URL and allowed only local callbacks. Updated Site URL to the supplied verified production origin and added its exact `/auth/callback`, preserving all existing local redirects and Google/anonymous/manual-linking settings. Reread configuration confirmed success. No secrets printed and no local development origin/environment values changed.
- Updated deployment guide to actual repository/production status. Google consent/login completion, real registration and Search Console/Naver ownership/indexing remain unverified; HTTP checks do not establish these. Existing local country-selector/source changes are still uncommitted and were not silently pushed/redeployed during this verification.

## 2026-11-11 - Visible country select field

- Replaced the subtle text/transparent chooser with a visible 180px white native select, blue-gray border, rounded corners, right-aligned chevron and 44px minimum target. Current-country heading remains visually hidden for correct document semantics; native select itself now displays the country. Preserved native mobile picker, keyboard access, language and direct navigation.
- Country-switch markup/CSS only. Whitespace check and existing bounded desktop/mobile country-switch DOM/navigation checks passed without screenshots. Local changes only; no commit/push/deployment performed.

## 2026-11-11 - Switch countries from the current country name

- Country name now opens a native Korea/Taiwan chooser on desktop and mobile. Kept a plain current-country H1 (or paragraph when the event modal owns the H1), added a small chevron/44px target and keyboard focus indication, and enabled pointer events only on the control inside the non-interactive map heading. Native select is an overlaid sibling, so option labels do not contaminate the heading text.
- New country-switch component navigates directly to the selected country's base route with current UI language, clearing previous region/query/page/event parameters. Homepage selection/back behavior unchanged. Updated explorer, CSS and README.
- Verification: typecheck and whitespace check passed. Bounded headless DOM QA at desktop 1280px and mobile 390px verified hit-testing, both country options, Taiwan/Korea round trips, preserved English UI, cleared filters/page and one correct H1; no page errors/screenshots. Local source updated; this turn did not commit/push or verify a Vercel deployment. Existing `.openai/hosting.json` and generated `next-env.d.ts` modifications left intact.

## 2026-11-10 - Prepared GitHub/Vercel publication (accounts pending)

- User requested Git-backed Vercel deployment. Existing local Git repository has no remote; GitHub/Vercel plugins were discovered but neither is installed/connected. Suggested both and continued local preparation; no remote repository, push, Vercel project, paid plan or deployment has been created. Default intended target is a new private `festiva` repository, subject to actual connected account/name availability.
- Added minimal Next.js `vercel.json`, Node 24.x engine pin/package-lock metadata, `.vercel`/isolated build/log ignores and Korean `docs/DEPLOY_VERCEL.md` with runtime-only environment variables and production Supabase callback setup. Actual keys remain only in ignored local configuration. App needs existing Supabase public config, Geoapify, analytics write key and Google-enabled flag; no runtime Google secret/service-role/management credential required.
- Addressed verified Vercel 4.5MB function request limit: original-image selection remains 10MB/1200px JPEG conversion, transferred JPEG capped at 3MB on client/server and total Server Action budget at 4MB. Added three-language failure messages and meaningful compressed-file boundary/cleanup coverage. Database bucket limit unchanged. No publishing or authentication behavior otherwise changed.
- Verification: production build passed in ignored `.next-deploy-check` using an optional `FESTIVA_BUILD_DIR` config override so the original port 3000 dev output was not overwritten; restored portable generated-type references afterward. Twenty-four unit tests passed; typecheck/whitespace checks passed. Candidate-source scan found no configured server secrets/private-key/token patterns, `.env.local` is ignored and no env/private-key paths appeared in Git history. Legacy already-deleted static dist files belong to the prior migration; pre-existing `.openai/hosting.json` modification left out of the source commit.
- Next: after account connections, inspect identity and repository availability, create/push intended private repository, import/connect it to Vercel with production environment variables, deploy, register exact production OAuth callback and verify live map/auth/registration/SEO/traffic. Do not claim deployment before returned ready state. Do not use arbitrary preview callbacks or copy local development-only variables to hosting.

## 2026-11-10 - Mobile posters collapsed by default

- Mobile catalog now defaults closed, leaving only a small bottom 'show posters' button. Opening displays a 124px horizontal strip with 72px thumbnails instead of the previous 184px panel/106px thumbnails; bottom button closes it again. Coordinates sit above the button/strip, avoiding overlap. The region strip remains always available beneath the masthead, and desktop catalog still defaults open. A shared optional user choice drives both catalog toggles; mobile CSS suppresses the desktop-open SSR panel until responsive hydration.
- Updated explorer and responsive CSS plus README. Typecheck and whitespace check passed. Bounded headless DOM QA at 320/390px verified default hidden catalog, 124px height, thumbnail bounds, toggles, modal open/close, coordinate separation, retained region strip and default-visible desktop catalog. No screenshots, new tests or production rebuild.

## 2026-11-10 - Always-accessible mobile region strip

- Moved regional filter links out of the collapsible search/settings controls into the shared map content. Mobile now shows one horizontally scrollable row directly below the opaque masthead, with 44px targets and existing selected-state styling; selecting a region keeps it centered in the strip after navigation. Country heading/map zoom controls move below this row with safe-area-aware positioning. Search/account/language/catalog/traffic remain in the on-demand panel; desktop regional layout and crawlable URLs preserved.
- Updated explorer, CSS and README. Typecheck/whitespace check passed. Bounded DOM QA at 320/390px verified one visible strip outside the panel, horizontal overflow, below-header placement, no heading overlap, real region navigation/active scroll and desktop resize. No screenshots, new test files or production rebuild.

## 2026-11-10 - Clearer mobile masthead grouping

- Reworked the map's mobile masthead into an opaque white full-width bar with a subtle bottom border so grid lines no longer pass through its contents. Smaller 24px wordmark has its own flexible column; muted back action, paired search/settings on a single faint background with an internal separator, and a blue primary add button establish clear grouping. All actions keep 44px touch targets and consistent 10px corners. Desktop and top-overlay behavior unchanged.
- CSS-only change. Whitespace check passed. Bounded DOM checks confirmed opaque header, separate non-overlapping groups at 320px and the primary action's contrast. Existing mobile overlay QA passed again at 320/390px, including focus, search preservation, Escape, nested account, catalog toggle and desktop resize. No screenshots, tests added or production rebuild.

## 2026-11-10 - On-demand mobile controls over the masthead

- Mobile country/region maps now keep a compact back/brand/search/settings/add row. Search and settings buttons open one native top-anchored dialog covering that row; search, regional links, account/language/catalog controls and traffic are no longer permanently stacked above the map. Country heading moves up to 90px. Existing poster strip and coordinate placement remain; desktop keeps the previous search/filter/toolbar arrangement.
- Added `mobile-atlas-controls.tsx` with a 700px responsive subscription, native focus containment/backdrop/Escape, appropriate initial focus (search input only for search opener), body scroll restoration and opener focus return. Shared controls preserve unsent search text between openings. Catalog toggle closes the panel immediately; links/search keep existing URL navigation. Desktop regional links remain server-rendered/crawlable; CSS hides the desktop shell on mobile before hydration. No map component remount is introduced by opening controls.
- MinimalMasthead accepts optional mobile actions. Updated explorer, responsive CSS, translated control labels and README. Typecheck, 23 unit tests and whitespace check passed. Bounded headless DOM checks passed at 320/390px and desktop resize: collapsed controls absent, panel covers masthead, autofocus, preserved query, Escape/focus return, poster hide, nested account dialog and panel bounds. Corrected search-input Escape consumption and nested account cancel bubbling found during QA. No screenshots or production rebuild.

## 2026-11-10 - Minimal unified account/language/catalog controls

- Replaced separately floating login/language/catalog pills with one compact shared `SiteTools` group. Account and catalog actions are icons with localized accessible labels/native hover titles; language keeps only its selector. Removed individual borders, globe icon in this group and catalog text; one light shared background and thin divider remain. Catalog arrow/expanded state reflects open/closed status.
- Explorer owns the three controls so toggling uses existing local catalog state; SiteChrome renders the account/language group only outside country/region explorers, preventing duplicates. Desktop stays top-right; mobile map tools sit on one row between regional filters and country heading. Other-page/home mobile placement remains bottom-right. Account dialog and in-dialog language controls retain their behavior.
- Updated site-tools, account-control, explorer/site-chrome, translations and responsive CSS; removed obsolete catalog-button positioning. Typecheck, 23 unit tests and whitespace checks passed. Bounded headless DOM checks verified icon-only borderless buttons, exactly one group, catalog hide/show and accessibility state, account dialog/Escape, language switching, desktop/mobile bounds and no search/filter/heading overlap. Adjusted mobile group from 186px to 190px after detecting a 2px filter overlap; final layout check passed. No screenshots or production rebuild.

## 2026-11-10 - Traffic moved beneath the top-left country heading

- Moved country heading from the lower-left map corner to the upper-left below search/filters (below language/account controls on mobile). Rendered traffic inline beneath the country name rather than as a separate fixed bottom overlay. Coordinates remain in their existing lower-left position. Home traffic sits top-left; counters use small muted text with a transparent background. No duplicate country counter or collection/API changes.
- Updated explorer/site-chrome, optional inline counter styling, responsive CSS and README. Typecheck and whitespace check passed. Bounded headless DOM checks at desktop 1280px and mobile 390px verified one counter below the country title, transparent background, no overlap with coordinates/search/filters/account/language controls, and home top-left placement. No screenshots or production rebuild needed for this layout-only change.

## 2026-11-10 - Activated configured Google provider

- User completed Google/Supabase setup. Verified the live Google provider is enabled with a configured client ID; provider secrets were not read into logs or changed. Enabled the previously disabled manual identity linking setting and added the exact localhost/127.0.0.1 application callback URLs while preserving existing redirects and anonymous posting.
- Changed ignored `.env.local` to `GOOGLE_AUTH_ENABLED=true`. Existing port 3000 development server picked it up. No Google secret needed in the runtime app; the user's provider configuration remains in Supabase.
- Verification: reread live auth configuration, confirmed enabled login button, submitted the server OAuth action in a fresh headless browser and observed Google's `accounts.google.com/v3/signin/identifier` page. Stopped before entering credentials or consenting. The initial browser harness clicked before hydration; waiting for the React handler resolved it. Its redirect-interception assertion also missed the main redirect, so the final observed page host/path was used as evidence rather than claiming that assertion passed. Actual account signup, identity conversion, cross-browser sign-in and logout still require a real user's Google login.

## 2026-11-10 - Public corner traffic counters; removed administrator UI

- Replaced the administrator dashboard with a small left-bottom public counter on home/country/region discovery routes: today's estimated browser visitors (Asia/Seoul), cumulative page views and cumulative event-modal views. Mobile placement sits above bottom account/language controls. Three languages; refreshes about once a minute while visible, without requests per map/filter/language change. Private/auth routes omit it; failures do not fabricate zeros.
- Removed `/admin`, `/admin/analytics`, moderation UI/actions and dashboard password/cookie helpers; both former routes now 404. Removed obsolete dashboard CSS, summary types and the admin-password environment entry (including ignored local configuration). Reports and DB protections remain; trusted moderation is now performed through Supabase Dashboard. Google account functionality unchanged.
- Applied `202611100006_public_traffic.sql` through existing MCP: removed detailed `analytics_summary`, added key-protected `traffic_totals` returning only three numbers. `/api/traffic` validates/projects those fields, caches DB reads for 60 seconds and supplies CDN/browser caching. Raw records, browser/session hashes, referrers, write key and settings remain private. Existing collection/dedup/local exclusion retained. No administrator auth required to read the displayed totals.
- Verification: production build and 23 unit tests passed. Live rollback-only SQL verified exact aggregate shape, wrong-key rejection, raw-table protection, cumulative increments and removed detailed RPC. Bounded headless DOM/API checks confirmed live three-number response, former-admin 404s, three UI languages, mobile bounds/control separation, map corner placement and private-page exclusion without screenshots or fixture traffic. Owned QA server stopped; existing port 3000 server untouched. Updated README, smoke/integration test expectations and public-counter contract coverage.

## 2026-11-10 - Optional Google accounts and guest-event handoff

- Added a compact global account control and native dialog, Google signup/sign-in server action, PKCE callback, account event link and local sign-out. Three UI languages supported; no email/password or SMTP. Guest posting remains available. Member registration/private-event notices explain cross-device access. Legacy localStorage drafts stay local.
- Applied `202611100005_google_account_handoff.sql` through the existing project MCP. First-time Google identity linking retains the anonymous ID; existing-account retry uses a 30-minute HttpOnly proof cookie and hashed, inaccessible, single-use claim to move only that guest's events and referenced poster `owner_id` atomically. Existing Storage keys/files stay intact. Direct owner changes remain prohibited; source session loses private-event access after transfer.
- Callback allows only internal return paths, uses canonical public origin (validated local Host only in development), exchanges/verifies the Google session and redeems ownership proof. Errors/cancellation have translated retry guidance without displaying provider errors, tokens or codes. Auth routes noindex/no-store and excluded from analytics. Client receives minimal account display data, never provider tokens.
- Added `docs/GOOGLE_AUTH.md`, server-only env placeholders and `scripts/setup-google-auth.mjs` (default dry-run; explicit `--apply`, existing redirect preservation, project-matched private management credential option). The script configures the Google provider and manual identity linking, then enables the local runtime flag. Google Cloud authorized redirect is `https://mgkocrlncpomhdaoxxqh.supabase.co/auth/v1/callback`.
- Verification: final production build, 22 unit tests and diff whitespace check passed. Live rollback-only SQL verified linked/new-account ownership, private/published posters, expiry/replay rejection, claim permissions, former-guest RLS denial and new-member editing. Bounded headless DOM checks verified three languages, disabled setup state, native focus/Escape, mobile bounds, safe callback errors and guest event access without screenshots. Owned QA server stopped; original port 3000 server left running.
- Pending: Google OAuth client credentials have not been supplied. Live provider and manual linking remain disabled; `GOOGLE_AUTH_ENABLED=false` locally. Actual Google consent/signup/login/logout and cross-browser OAuth end-to-end remain unverified until keys are configured. User was asked asynchronously to place `GOOGLE_CLIENT_ID` / `GOOGLE_CLIENT_SECRET` in ignored `.env.local`; never send secrets in chat. Deployment still deferred.

## 2026-11-10 - Searchable modal URLs and multilingual SEO

- Kept the modal-first design and compatibility redirects; no standalone event detail page restored. Direct country `?event=ID` URLs now focus on one public event, server-render an open introduction dialog with an event H1 (readable without JavaScript), and carry their own title/description/canonical and stable poster URL. Expired events remain accessible but noindex. Closing the modal returns to discovery. Region chips became crawlable links with the existing styling; paginated listings keep independent canonical URLs. Internal search, empty/unknown region results and private/admin pages remain excluded.
- Added explicit `?lang=ko|en|zh-TW` versions and reciprocal canonical/hreflang/sitemap alternates. Proxy overwrites the internal locale header from an allowlisted URL parameter; explicit language takes priority over the preference cookie. Language selector preserves current event/filter/page parameters, map camera and form state. Client URL synchronization handles history navigation and stores the preference only after visiting, rather than during link prefetch. Event/source text is still original, not machine-translated.
- Added safe escaped JSON-LD for WebSite, collection ItemLists and breadcrumbs. Direct event documents emit Event data only with known dates and an address; no invented prices, ticket availability or organizer data. Shared cached explorer loader avoids duplicate metadata/render DB reads. Added default `/og` social PNG, SVG brand favicon and public `/images/events/ID` no-store redirect to renew short-lived Storage signatures without exposing private events.
- Sitemap now contains 100 current public base/region/event entries in the verified database, real update dates and language alternates; private/hidden/deleted/expired records omitted. Production canonical origin comes from validated public configuration or Vercel's production project domain, never arbitrary request hosts. Local builds/previews are noindex; previews also receive X-Robots-Tag. Added optional Google/Naver verification environment tokens and deployment/search submission instructions.
- Files: SEO helpers/shared explorer page, structured-data component, home/country/region routes, proxy/i18n/provider, modal/headings/filter links, sitemap/robots/site config, OG/image/favicon routes, CSS, env example, README and `scripts/seo.test.mjs`/test command. No DB schema/content writes or deployment.
- Verification: final production build and nineteen unit tests passed (canonical/alternate/page distinctions, safe/honest schema, stable image links, JSON-LD injection escaping, origin validation). Bounded headless browser with no screenshots verified explicit languages, event metadata/schema and one-event focus, modal language/close behavior, pagination/region links, search noindex, sitemap alternates, poster redirect, OG PNG, local robots and JavaScript-disabled event visibility; no page errors. Final language URL/history check preserved map/search and matched UI language. An initial dev QA attempt detected the user's existing server on port 3000 and left it untouched; used an owned production server on 3011 and stopped it. Initial region QA needed an explicit navigation wait; rerun passed.
- Still external: set the real public domain before deployment, supply ownership-verification tokens as needed, submit sitemap to Search Console/Naver and inspect live URLs. Public indexing/rich-result eligibility has not been verified against a live deployment and is not guaranteed by markup alone. Guidance consulted: Google Event structured-data, pagination, international URL/hreflang docs and Next.js metadata docs.

## 2026-11-10 - Private traffic and festival analytics

- Added first-party Supabase analytics and a password-protected `/admin/analytics` dashboard, independent of visitor signup/admin JWT roles. Dashboard supports 7/30/90-day browser visitors, sessions, page views, event views, daily chart/table, top twenty events, Korea/Taiwan exploration and referrer hosts, using Seoul dates. Twelve-hour signed HttpOnly admin cookie, timing-safe password comparison, attempt throttling and lock action; all UI translated into three languages.
- Applied `202611100004_analytics.sql` through the existing project MCP: RLS/revoked direct reads on hits/settings, indexed records, session/event unique index, public-event checks, key-protected ingest and aggregate RPCs. Generated independent server-only write/admin secrets in ignored `.env.local`, registered only the write-key hash in DB and documented deployment variables. No plaintext credentials printed, service-role key added or visitor signup introduced.
- Public page navigation tracker and actual introduction-modal opens collect asynchronously. Client suppresses language/refresh-of-components/reopen duplicates and serializes initial requests so identity cookies arrive before the next hit; DB enforces idempotent request IDs and one event per session. Browser cookie lasts one year; sessions expire after thirty minutes without hits. No raw IP/full URL/query/UA/account ID stored: HMAC browser/session hashes and referrer host only. Server allowlists/bounds payloads, checks same origin and applies per-instance rate limits. Localhost/Vercel previews, common bots, hidden pages and DNT/GPC are excluded. Not concurrent-user counting or verified humans.
- Files: analytics client/path/schema/server helpers, tracker, ingest route, dashboard/actions, modal/site chrome wiring, database types, CSS, i18n, env example, tests and README. Tracking stays outside registration/private/admin routes; visitor-facing poster/grid design unchanged. No advertising/deployment work performed.
- Verification: production build and sixteen unit tests passed. Live transaction verified request/event dedup, ignoring nonexistent/nonpublic targets, seven-day summary and anon rejection of raw reads/invalid-key RPCs; all fixture writes rolled back. Bounded headless browser (no screenshots) verified dashboard gate/login/lock, four metrics, seven-day range, language refresh, mobile bounds, exactly one page/event request despite modal reopen/language switch, local traffic exclusion and cross-origin rejection; no page errors. Browser telemetry was intercepted and never persisted. Temporary QA server stopped.
- Limits: counts are browser estimates and best-effort; filter-only changes are not new page views. Collection/password throttles are per process. Raw hit retention has no automated purge yet; review before substantial traffic. Admin password is available to the owner in `.env.local` as `ANALYTICS_ADMIN_PASSWORD`; localhost should show zero real traffic until public deployment (unless explicit local testing is enabled).

## 2026-11-10 - Korean, English and Traditional Chinese UI

- Added shared UI dictionaries and cookie-backed `ko`/`en`/`zh-TW` preference (default Korean). Root layout renders the selected HTML language/metadata on the server; client controls update immediately and refresh server content without navigating to a new URL. No translation API or dependency added, and user/source event titles, descriptions, venue/region names and addresses remain original content.
- Added compact global language selector plus selectors inside native create, cluster and event detail dialogs. Translated discovery/search, map hover links/controls, event modals, registration/address search, Tiptap labels/placeholder, private event management, reports, draft/error/not-found UI and known service notices. Known stored notices can be retranslated after a language switch.
- Kept the map translator callback stable so language changes do not rebuild WebGL/camera. Existing-event form hydration now keys on event ID rather than a new server object, preserving unsaved edits across refresh. Adjusted desktop/mobile selector placement away from catalog and masthead controls. Corrected admin event links to use their country.
- Files: `src/lib/i18n/*`, language provider/select, root layout, UI components/pages, CSS, `scripts/i18n.test.mjs`, package test command and README.
- Verification: final production build passed; all fourteen unit tests passed, including dictionary completeness/unique keys/interpolation, saved notices and untouched content (final dictionary additions rechecked). Bounded headless browser with mocked geocoding and no screenshots verified all three languages, map camera/search input preservation, registration text/location and editor labels, open modal/source content preservation, cookie reload, server-rendered private page and mobile width; no page errors. Final DOM bounds check verified no desktop/mobile selector/control overlap. No account/event writes or deployment. Temporary QA server stopped.
- Follow-up requested: GitHub-to-Vercel deployment and AdSense. Local branch is `main` with no Git remote configured; GitHub/Vercel CLIs were not available. No remote, push, deployment or ad script created. Official Vercel fair-use rules classify AdSense as commercial and require Pro/Enterprise rather than Hobby.

## 2026-11-10 - Taiwan discovery and registration

- Added `/taiwan`, home country selection with globe flight, shared country configuration and country-scoped poster lists/regions/markers. Home markers include both countries. Event modal links and legacy redirects resolve to the event's country; country pages reject mismatched event links. Kept Taiwan's page chrome as minimal as Korea and included Taiwan in sitemap/revalidation.
- Applied `202611100003_taiwan_events.sql` through the project-specific Supabase MCP: existing rows default to `kr`; country/location/timezone checks support Korea and Taiwan (including outlying Taiwan islands). Region view groups by country. Public-source ownership checks retain existing cases and add a restricted official Taiwan source/image/license case. RLS/anonymous ownership unchanged.
- Registration chooses Korea/Taiwan and defaults to the current country page. Country changes clear the old address/region/venue/coordinates. Geocoding filters and cache keys include country; client/server bounds and stored timezone agree. Source expiry follows each country's local date.
- Inserted six current official-source events with verified original image URLs, curated English introductions, dates/coordinates, OGDL-1.0/source attribution: Taiwan Open of Surfing, Taipei New Year's Eve, Pingtung Luoshanfeng Art, Xinshe Flower Carpet, Sun Moon Lake Fireworks Music Carnival and Maolin Butterfly Season. Source: https://data.gov.tw/en/datasets/7778, official daily activity ZIP. These are representative photos/posters, not necessarily edition-specific posters. No Korean events changed/deleted.
- `data/taiwan-events.json` and `scripts/import-taiwan.mjs` preserve the curated seed and verify images before optionally generating SQL; no automatic sync or service key added. Upserts preserve moderated publication states. Updated README, types and country validation tests.
- Verification: final production build, twelve unit tests and whitespace check passed. Bounded headless browser (no screenshots) verified animated Taiwan selection/center, six English cards, source/license and modal, Taiwan deep links/legacy redirect, form country default/reset/location gating, and 24 Korean cards with Korean links; no page errors. One live Taiwan geocoding request returned five valid results; reused it locally for form QA. No test accounts/events were written. Temporary QA server stopped.

## 2026-11-10 - Avoid automatic selection appearance in hover previews

- Disabled MapLibre popup `focusAfterOpen` for hover lists. Its default automatically focused the first link, making that row appear selected and keeping the popup open through the focus guard. Actual pointer hover and intentional keyboard focus retain their highlight.
- Verification: confirmed the library default and first-focusable behavior in installed source; TypeScript check passed. No browser run for this single-option fix.

## 2026-11-10 - Select events directly from map hover lists

- Map cluster/point previews now contain selectable event links opening the existing introduction modal. Grouped circular posters use the same interactive popup instead of a passive tooltip. Previews show up to eight titles and offer the complete group catalog when more events remain; marker clicks and touch catalog behavior are retained.
- A 350ms close delay bridges the pointer gap; hovering/focusing the popup keeps it open. Moving the map, Escape, switching markers and unmounting clear the preview/timer. Added orange row hover/focus states and loading/error feedback; no new dependencies or database changes.
- Files: `event-map.tsx`, `event-map-posters.tsx`, `globals.css`.
- Verification: production build and diff whitespace check passed. Bounded headless browser check verified cluster hover-to-list persistence, direct modal selection, grouped-poster hover selection, existing click catalog and mobile bounds; no page errors. Temporary QA server stopped. No event records were modified.

## 2026-11-10 - Tiptap introductions and clearer private saving

- Added lazily loaded Tiptap/StarterKit editor in registration step two: headings, bold/italic/underline, bullet/numbered lists, quote, HTTP(S) links, rule and undo/redo. Body limit is 20,000 plain-text characters. Formatting/content survives step changes; parent-echo synchronization cannot reset live editor selection/history. Over-limit or excessive-complexity content remains editable but cannot silently save an older valid snapshot.
- Applied `202611100002_rich_event_descriptions.sql` through the existing project-specific MCP launcher: nullable JSONB `description_content`, 20,000-character plain-text limit and a bounded JSON check. Updated typed records, save action and repository mapping. Server canonicalizes an allowlisted document and checks its derived text against submitted plain text. Rendered with small safe React components, without raw HTML or the editor runtime in read-only modals. Legacy plain text remains compatible; author view renders rich content too. No existing descriptions were rewritten.
- Renamed the action to ‘비공개로 저장’, updated success labels and added an entry to saved events in the registration dialog. This retains manual draft/private saving and the existing browser-based ownership model; it is not autosave. No login/cloud editor subscription or inline image upload added.
- Verification: final production build and eleven unit tests passed, including 20k limits, text/JSON consistency, malformed/unsafe links, unknown embed nodes and excessive nesting. Initial tests caught missing JSON breaking legacy plain forms; made it optional. An intermittent rapid-input browser check prompted echo-sync hardening; the complete final check passed: rich formatting/link/list, >5,000 characters, rejecting 20,001 before saving, step retention, private-save label, mobile bounds and formatted event modal without page errors. Geocoding/poster responses were mocked; no event/account fixtures were written. Live JSONB column verified after migration. Temporary QA server stopped.

## 2026-11-10 - Location-first registration and compact address UI

- New registration uses two steps: location first, then poster/title/required introduction/dates/optional link. Valid coordinates are required to advance, and address edits invalidate them. Controlled state retains poster and content on back/next; editing an existing event starts at the content step. Added accessible step navigation, heading focus and modal scroll reset.
- Consolidated address input and optional map into one compact card with icon search and a quiet country label. Removed duplicate success/status paragraphs; errors/coarse-location guidance remain. Retained small Geoapify/OSM attribution links according to provider guidance. Location picker is 220px desktop/200px mobile with no coordinate grid or HUD; explorer globe keeps both. Manual coordinate fields remain folded.
- Files: `event-form.tsx`, `address-search.tsx`, `event-map.tsx`, CSS, README. No database/API/dependency changes.
- Verification: final production build passed. Read-only browser with mocked geocoding and local tile/image fixtures verified location-first gating, stale-address rejection, poster/title/introduction preservation across steps, no redundant success messages, 220px map/no coordinate HUD and mobile bounds with no page errors. Initial check caught first-step inputs losing shared styling and overflowing mobile; extended the form input selectors and reran successfully. No API credits or database writes used for this check. Temporary QA server stopped.

## 2026-11-10 - Require introductions, make place labels optional

- Introduction is always visible and required (trimmed non-empty text, up to 3,000 characters), including form/server validation. Region, venue and official link are optional; address-derived labels may be edited/cleared. Coordinates remain required. Empty region saves use `unassigned` internally; empty region labels are omitted from chips, region directory, sitemap and modal facts.
- Applied `202611100001_event_form_requirements.sql` to the configured FESTIVA project through its existing local Supabase MCP launcher. Region/venue DB checks now accept empty strings and default to empty. A NOT VALID check requires descriptions on new/updated authored published events, preserving historical records and allowing imported public-source records without rewriting their descriptions. Old drafts with missing introductions get an actionable message when publishing.
- Files: form, event validation/actions, explorer, sitemap, event modal, SQL migration, validation tests and README. No existing event content was changed.
- Verification: inspected live constraint definitions/defaults after migration. Final production build and nine unit tests passed; browser confirmed visible required introduction, acceptance of a short sentence, optional blank region/venue/link and no page errors. No real event/account fixtures created. Temporary QA server stopped.

## 2026-11-10 - Address search and automatic event coordinates

- Added server-only Geoapify integration (`GEOAPIFY_API_KEY`, env example/local placeholder). User supplied the key; verified configured status without printing it. `/api/geocode` POST validates query/country, filters invalid or out-of-registration-range provider coordinates, maps at most five candidates, retains attribution, and has timeout, bounded cache and per-instance request limits. Provider URLs/keys/errors stay server-side.
- Registration now starts with country/address search before region/venue. Selecting a candidate fills address, coordinates and region, plus venue when empty. Editing the address invalidates stale coordinates. Map and numeric coordinate inputs are collapsed and lazily mounted; coarse results open the map for confirmation. Existing manual placement and draft/edit behavior remain. Korea-only registration matches existing DB/validation; no overseas schema migration was applied.
- Files: `address-search.tsx`, `event-form.tsx`, `lib/geocoding.ts`, `api/geocode/route.ts`, CSS, env example and README. Added normalization tests for malformed/foreign/out-of-bounds results, duplicates and precision. No dependency/database change.
- Verification: final production build and eight unit tests passed. Live provider queries returned Seoul City Hall and Busan BEXCO candidates. Browser confirmed live address search, selection mapping to 37.5667893/126.9784204, address edits clearing the point, lazy map/numeric confirmation, mobile width and invalid-query 400 with no page errors. Initial browser check found the internal Next request URL normalized to localhost, rejecting valid 127.0.0.1 Origins; switched same-origin checking to the Host header and reran successfully. OSM tiles intercepted locally during map check; no event/visitor creation. Temporary QA server stopped.

## 2026-11-09 - Keep events accessible beneath representative posters

- Circular posters now have orange count badges when representing multiple events. Hover shows up to five member titles rather than only the representative's facts. A single actual event still opens its introduction directly.
- Fixed collision handling: markers within the existing 64px poster spacing are merged into the visible representative's membership instead of skipped. Groups retain both cluster IDs and individual event IDs; clicking expands and deduplicates their complete memberships into the existing paginated catalog. Duplicate rendered tile features are ignored. Group-only hover no longer presents one representative's dates/location as shared group facts.
- Files: `event-map-posters.tsx`, `event-map.tsx`, `globals.css`, README. No new dependency, API or database changes.
- Verification: final production build passed. Read-only production browser confirmed a nine-event badge opened a nine-event catalog with nine cards, five hover titles, and introduction close returning to the catalog; no page errors. Temporary QA server stopped.

## 2026-11-09 - Browse clustered events without zooming

- Large orange cluster points now preview count and up to five titles on hover. Click/tap opens the complete cluster's poster catalog instead of automatically expanding the camera. Circular representative posters open that same catalog; individual posters still open event information. Applies on both home and country maps.
- Added `event-cluster-dialog.tsx`: native modal, 24-event pages using the existing bounded public poster endpoint, loading/error/retry, responsive grid, focus/scroll restoration, and nested event dialogs that return to the same catalog page. Cluster membership comes from MapLibre leaves (bounded by the existing 5,000-point map limit). Disabled EventCard route prefetch because primary interaction already has modal data. README updated.
- Verification: final production build passed. Read-only headless production check confirmed five hover previews, no camera movement on cluster click, next-page loading, event modal/Escape returning to catalog, representative-image group selection and mobile 366px bounds with no page errors. Initial check caught React cancel bubbling closing both dialogs; guarded the catalog cancel handler to handle only itself, and the complete rerun passed. Used one canvas capture for marker targeting; no repeated visual review or database writes. Temporary QA server stopped.

## 2026-11-09 - Full event information in explorer modals

- Removed standalone public event detail content. The former `/events/[id]/[slug]` route is a compatibility-only 308 redirect to `/korea?event=ID`; published-event links, creation/edit success navigation and map popup links now target/open explorer modals. Private author editing routes remain.
- The shared modal now contains the uncropped original image, dates, venue/address/region, introduction, status, official link, complete source/provider/license information and reporting. Desktop uses a wide two-column scrollable layout; mobile stacks image and content. Removed the detail-page link. Direct modal links are server-resolved with public visibility checks, close removes the event query, and sitemap excludes individual-event URLs. Proxy now handles session cookies only.
- Updated unit and integration expectations for the new URLs; old integration detail HTML/schema assertions no longer apply. README documents the behavior. No database changes.
- Verification: production build and all seven unit tests passed (updated the old URL expectation after its initial expected failure). Read-only production smoke checks passed. Headless check of the user's Pyeongchang link confirmed 308→explorer modal, image/facts/reporting, desktop 1040px/mobile 366px bounds, Escape clearing the query, card clicks staying on the map, sitemap exclusion and no page errors. Did not run the integration suite that creates database fixtures. Temporary QA server stopped.

## 2026-11-09 - Orange points and circular representative posters

- User corrected the marker direction: restored large constant-opacity markers, now orange with white outlines. Points do not fade on zoom. At zoom 6–7 a single 48px circular thumbnail appears over each eligible rendered marker. Clusters use their first leaf as the representative at the cluster's actual center; further zoom separates them. Hover/focus information and click/tap dialogs remain.
- Updated poster selection to use rendered cluster/point features rather than independent raw coordinates, retaining overlap spacing and the 36-poster cap. README updated.
- Verification: final production build passed. Headless production check confirmed no far-out posters, zoom reveal, 48×48 circular images, hover details, modal/Escape and hiding on zoom out, without page errors. Temporary QA server stopped.

## 2026-11-09 - Posters revealed by map zoom

- Replaced prominent bubble markers with small flat dots. At zoom 5.2–6.5, non-overlapping 44×62 poster thumbnails progressively appear at actual event coordinates. Hover/focus reveals title, venue/region and dates; click/tap opens the existing accessible introduction dialog. Zooming out hides posters. Globe, clustering, picker and right-hand catalog remain.
- Added `event-map-posters.tsx`, `/api/map-posters` and repository lookup: public/unexpired-source filtering, UUID validation, max 36 IDs/request, viewport selection/collision spacing, lazy image signing, abort/stale-response handling, bounded 128-event memory cache and 4-minute refresh on navigation. Images retain their aspect ratio. No schema/dependency changes.
- Verification: production build passed. Headless production check found eight visible posters, opacity increasing from 0.23 to 1 on zoom, hover info, modal open/Escape close and posters removed on zoom out. Invalid API IDs returned 400; no page errors. No repeated screenshots or real writes. Temporary QA server stopped.

## 2026-11-09 - White and blue interactive globe

- Replaced the separate d3 landing globe with the shared MapLibre globe projection. Home shows a responsive large sphere with blue latitude/longitude lines, pale land, country outlines and real event coordinates; country selection flies to Korea before routing. Korea exploration uses the same white/blue style and can zoom back to a sphere with the ◎ control. Existing poster panel, filters, clustering and event links remain.
- Restored geography from local Natural Earth world geometry without external explorer tiles. Adaptive grids cover the whole globe at low zoom, and coordinates follow camera movement. Simplified outlines do not gain street/building detail on zoom. Registration picker remains a raster location map, now in the light palette.
- Files: `event-map.tsx`, `globe.tsx`, home `page.tsx`, `globals.css`, README. No new dependency or database change.
- Verification: final production build passed. Headless production browser confirmed drag rotation, Korea flight/navigation, globe reset, mobile panel bounds/no horizontal overflow, zero external tile requests and no page/console errors. Inspected the final landing screenshot. An earlier browser script timed out because Korean selectors passed through PowerShell became question marks; replaced those test selectors and the final check passed. Temporary QA server stopped.

## 2026-11-09 - Fullscreen coordinate atlas

- Korea and region exploration now use a fullscreen coordinate grid with glowing event points, floating search/region controls and a collapsible poster panel. Mobile uses a horizontal poster rail at the bottom. Exploration no longer fetches external map tiles; the registration picker still uses real basemap tiles for location selection.
- Fixed MapLibre v6 worker loading in the Next.js bundle with `setWorkerUrl(new URL(..., import.meta.url))`. The earlier canvas/control-only checks did not detect worker failure; actual source rendering was confirmed during this change.
- Verification: final production build passed. Headless browser checked full viewport sizing, panel toggling, mobile rail bounds and zero external tile requests in exploration. Inspected the rendered desktop screenshot with visible grid and event points; confirmed the bundled worker returned 200 without worker errors. README updated.

## 2026-11-09 - Coordinate-focused map styling

- Restyled the interactive and registration maps with a dark, desaturated basemap, adaptive latitude/longitude grid, a live center-coordinate readout, and cyan event/pin markers. Zoom, clustering, picker interactions, and map attribution remain. Raster basemap labels remain faintly visible; no street data or location services were removed.
- Verification: production build passed; a local headless browser check confirmed the coordinate readout, zoom control and map pin selection. OSM requests were intercepted and fulfilled locally during the check. Visual styling was not inspected in a screenshot.

## 2026-11-09 - Interactive event and location maps

- Replaced the Korea explorer's static regional SVG with a MapLibre map: pan/zoom, clustered individual event coordinates, click-through event titles, and region-filter bounds. Fetches minimal public marker data independently of the 24-card pagination and applies the same region/search/expiry filters (bounded at 5,000 with a visible notice). Registration and editing use the same map to click or drag the location pin; direct coordinate entry and a static SVG fallback remain.
- Added runtime `/api/map-config`: defaults to OpenStreetMap standard raster tiles with attribution; `MAP_TILE_URL` and `MAP_TILE_ATTRIBUTION` allow a different HTTPS provider without rebuilding. Public OSM tiles are best-effort, have usage restrictions and no availability guarantee; choose an appropriate provider before significant production traffic. README documents this and the 5,000 marker limit.
- Verification: production build and seven unit tests passed. A headless browser check exercised map creation, zoom, attribution and location picking with all external OSM tile requests intercepted and replaced by a local image; no automated map traversal used the public tile servers. Region fitting was added after that browser check and verified by the final build. Existing coordinates are displayed as supplied; no address geocoding or coordinate correction was added.

## 2026-11-09 - Combine event registration fields

- Combined poster upload and event details into one form for the creation modal, direct editing, and legacy draft import. Preserved validation, image processing, anonymous publishing, saving, and location selection. Removed the unused staged-form behavior and unfinished OCR prompt from this flow.
- The user raised a global-coverage concern while Kakao Maps was being considered. No Kakao integration or environment variables were added. Keep the existing Korea SVG map and manual coordinates until the mapping and search providers are chosen; assess international coverage, Korean address quality, data storage and cost before integrating.
- Verification: production build and seven unit tests passed. No live event publication or new address-search API was tested. Next: decide the worldwide map/search architecture, then implement precise zoom, search, and pin placement.

## 2026-11-09 - Remove the standalone event creation route

- Removed `/events/new`; all create buttons now reuse the same modal, including the full site header, my events and legacy local-draft import. Legacy local drafts still open prefilled in place. Modified/new-tab links use `/?create=1` (with optional draft ID) and the masthead opens the modal and removes those transient parameters. Direct `/events/new` requests return 404.
- Updated smoke and integration test routes and removed the obsolete robots entry. Existing edit and cloud-draft routes remain intact.
- Verification: production build, seven unit tests and HTTP smoke tests passed. Headless browser checks passed opening a legacy draft without navigation, query fallback with prefilled data and cleared URL, and opening the modal from the header. Live database integration was not run.

## 2026-11-09 - Open event creation from the plus button

- The minimal masthead plus link opens the existing two-step event form in a native modal on both home and Korea pages. Normal link fallback and `/events/new` remain available. Publishing or saving a draft from the modal shows a completion state without navigating; optional links open the saved event or draft, and the current route refreshes. Closing is disabled during server submission.
- The dialog supports Escape/backdrop closing, focus restoration, background scroll lock, a scrollable mobile layout, and form-step scrolling inside the dialog. Existing direct-page and edit form submission behavior is unchanged.
- Files: `event-create-button.tsx`, `minimal-masthead.tsx`, `event-form.tsx`, `globals.css`.
- Verification: production build and seven unit tests passed. A local headless-browser check passed modal opening without navigation, poster upload, advancing to the information step, Escape close, and focus restoration. Live database submission was not exercised in this check.

## 2026-11-05 - Remove the slow paper animation

- User reported jank and unnatural motion in the production build and requested removal. Deleted the custom Canvas paper renderer and its preview script, uninstalled the added Playwright dev dependency, and restored a normal native event dialog with focus restoration, Escape/backdrop close, scroll lock, and the original event information and links.
- Investigated page-turn libraries without adding one. `grabfold` 0.1.0 supports a calendar binding and optional GPU curl, but is new, its WebGL renderer uses image textures, and its documentation notes single-page/back-face and accessibility limitations; confirm actual poster behavior and performance before considering it. `react-pageflip` supports HTML and bottom-corner turns but is primarily a book layout and must be assessed for the desired vertical standalone sheet.
- Verification: production build passed; no repeat visual capture, respecting the user's request to reduce verification overhead. Next step: evaluate a small isolated library prototype before integrating it into the event dialog.

## 2026-11-05 - Replace strips with a continuous corner lift

- Replaced the 24 DOM strips with a canvas-rendered, two-sided sheet. A diagonal curl begins at the bottom-right corner in the original card position; the sheet moves to a portrait details panel and returns along the same path. The back uses a rendered snapshot of the real semantic details, including scroll position on close. The source stays visible until the textures are ready; preparation failure and reduced motion use the normal accessible dialog.
- Kept Escape/backdrop/close behavior, focus restoration, image attribution and canonical links. Added resize handling and removed repeated copies of the details markup. Main files: `event-poster-dialog.tsx`, `event-card.tsx`, `paper-surface.ts`, `globals.css`.
- Added an optional standalone `scripts/preview-paper.mjs` and Playwright development dependency. Run `npx playwright install chromium` once, then `node scripts/preview-paper.mjs`; screenshots go to the OS temporary directory. `PLAYWRIGHT_EXECUTABLE_PATH` can select an installed Chromium.
- Verification: loaded the real Korea page in automated Chromium and inspected initial standalone curl frames. Corrected visible triangle seams in the renderer. TypeScript and final production build passed. The integrated animation was not visually rechecked after the user requested less verification/credit usage; further repeated capture was stopped.
- User preference: focus on implementation and keep repeated screenshots/verification concise.

## 2026-11-05 - Start the poster lift in place

- Synced sheet geometry and modal travel to one animation progress: the lower edge starts bending while the sheet stays aligned with the source card, then the sheet moves and grows toward the modal. Closing reverses the same path. The background darkens later and the close control fades in; the animated front image is fitted against the changing visible dimensions to match its original card.
- Files: `src/components/event-poster-dialog.tsx`, `src/app/globals.css`.
- Verification: production build and seven unit tests passed. Browser visual QA was not run; verify the perceived lift and continuity with the user on desktop and mobile.


## 2026-11-05 - Bend and turn the poster sheet

- Replaced the React Peel overlay after user feedback: its peel exposed a separate layer rather than turning the poster itself. The modal now animates a double-sided sheet made of 24 connected horizontal 3D strips; the lower edge turns first, the back carries the event content, and closing reverses the motion. Reduced-motion mode presents the final content directly. Removed the unused React Peel dependency.
- Files: `src/components/event-poster-dialog.tsx`, `src/app/globals.css`, package files.
- Verification: production build and seven unit tests passed. No browser visual verification was performed; assess the curvature, rendering performance and feel on desktop and mobile with the user.


## 2026-11-05 - Lift poster and reveal its back

- User clarified that the bottom edge should lift from the page and reveal the introduction on the physical back; closing should reverse to the original poster slot. Replaced the previous face-up crossfade with two genuine 3D faces, hinged X-axis rotation and vertical translation that keeps the finished back within the centered modal. The source poster is hidden while lifted and reappears at the end. Intro retains the image alongside event information, with a stacked mobile layout.
- Reduced-motion mode jumps to the visible back; close uses the reverse path and a matching delay. README reflects the final behavior.
- Verification: production build with TypeScript and `git diff --check` passed. Browser access host was unavailable in the prior check, so actual animation appearance and slot alignment still need visual review. No DB or deployment changes.

## 2026-11-05 - Lift poster without turning it over

- Replaced the 180-degree flip with an upper-edge-hinged lift: the lower edge rises toward the viewer, the card enlarges and settles face-up, and the poster surface fades into a larger view of the original image beside the event description. Closing reverses the movement. Geometry now aligns top edges to prevent a jump with the changed transform origin.
- Added a responsive image-and-description layout; on narrow screens the poster sits above the scrollable description. Original source image remains contained and attributed; reduced-motion mode displays the result directly. Updated README wording.
- Verification: production build including TypeScript and `git diff --check` passed. The browser access host was unavailable in the previous check, so movement and mobile layout have not been visually verified. No database or deployment changes.

## 2026-11-05 - Larger bottom-up poster flip

- Changed poster modal animation from a sideways Y-axis turn to a bottom-up X-axis flip: the lower edge comes forward as the poster moves to the center, and closing reverses the motion. Slowed the transition and adjusted perspective for a paper-like movement; reduced-motion mode shows the back directly.
- Increased the modal to up to 760 × 820 px, nearly full-screen on small phones, and enlarged detail typography. Close delay matches the longer reverse animation.
- Verification: production build including TypeScript passed. Browser visual QA remains unavailable because the browser access host was unavailable in the preceding check; actual animation appearance still needs a browser review. No DB or deployment changes.

## 2026-11-05 - Flipping poster details modal

- Public `EventCard` links now intercept ordinary in-app activation to open a native modal: the selected poster moves from its screen position to a centered card, flips to reveal event title, date, venue, description, source/license attribution and official/detail links, then reverses on close. Ctrl/Cmd/shift/alt clicks keep normal link behavior; canonical detail URLs remain server-rendered and indexable.
- Added `EventPosterDialog` using native `showModal`, keyboard focus, Escape/backdrop/close controls, focus restoration, background scroll lock, mobile scrolling and reduced-motion handling. User-created draft/management cards are unchanged. TourAPI image is displayed unmodified and source attribution remains visible.
- Verification: production build/TypeScript, seven unit tests, smoke routes, and real public event search/SSR-link/direct-detail/JSON-LD HTTP checks passed. CUA reported browser access host unavailable, so animation playback, focus interaction and responsive visuals could not be visually tested. No DB or deployment changes.

## 2026-11-05 - TourAPI replacement with official event images

- User asked to replace the previously imported public events with TourAPI and required images; user later suggested AI-generated alternatives for missing images. The configured key was actually URL-encoded, so the importer accepts both Encoding and Decoding keys without logging them. TourAPI returned 111 ongoing/upcoming records; all 111 had an available official image, so no AI image was generated or needed. The importer currently skips records without an accessible, licensed source image; AI fallback is not implemented.
- Applied `202611050003_tourapi_images.sql`: TourAPI sources have immutable numeric content IDs, mandatory HTTPS image URLs constrained to `tong.visitkorea.or.kr`, and required Type1/Type3 rights metadata. Non-visitor rows remain uneditable/unforgeable by ordinary clients; user submissions retain verified poster requirement. `event-repository` displays the original unmodified official image; card/detail alt text calls it a representative image, not necessarily a poster. Detail attributes source, provider and license; source images use contain with no crop/hover zoom.
- Created `scripts/import-tourapi.mjs` / `npm run import:tourapi`. Defaults to read-only, uses official paginated search plus detail calls, normalizes both key forms, checks date/location/rights and verifies each image response before import, and updates by stable content ID without restoring hidden/deleted records. `--apply --replace-standard` verified the 111 new records through public RLS before soft-deleting 64 old national-standard imports; it targets only that source, preserving visitors, reports and user-created events. Legacy importer writes are disabled to prevent accidental republishing. Historical source rows remain recoverable; no automatic schedule is configured.
- Live DB check: 111 published TourAPI events, 111 image URLs and 111 unique IDs; all 64 prior source rows are deleted/unpublished. Original images may be photos and remain hosted by the provider, so future availability depends on that service. Source API supplies Type3 images (attribution, no changes); no edits/transcoding were applied. The API quota is consumed by list/detail calls; avoid repeated dry runs unnecessarily.
- Verification: three dry runs and the actual import verified all 111 image responses; production build/TypeScript, seven unit tests, smoke and full live integration passed. Integration included visitor source-forgery/foreign-edit denial, service-role rejection of missing/off-host TourAPI images, past-event filtering, user poster requirements, moderation, reporting and fixture cleanup. Real search/detail/sitemap and sample official image response passed. `.env.local` remains ignored. Browser host was previously unavailable; no visual QA. README documents operation, source limitations and lack of automatic/AI fallback.

## 2026-11-05 - TourAPI environment placeholder

- Added the blank server-only `TOUR_API_SERVICE_KEY` setting to `.env.example` and the ignored local `.env.local`, preserving existing settings. README explains obtaining the data.go.kr Decoding key, setting it only in server environments, and restarting the server.
- Verification: confirmed `.env.local` is Git-ignored. No key was supplied, and TourAPI calls, poster matching and collection have not yet been implemented or verified.

## 2026-11-05 - Imported national public festival data

- Downloaded the official public-data portal's 전국문화축제표준데이터 (dataset 15013104) through its own download metadata/JSON endpoints; no third-party scraping or API key. Of 1,372 official rows, 75 were ongoing/upcoming in Korea time, and 64 remained after excluding invalid/missing coordinates and conservative title/start-date/venue duplicates. Inserted and publicly verified 64 events in the dedicated FESTIVA Supabase project; all have source/reference dates. There are 15 public region filters. All test fixtures/visitors were removed after verification.
- Applied `202611050001_public_festival_sources.sql` and `202611050002_hide_past_source_regions.sql` through the existing scoped official Supabase MCP. Imported events have no visitor author or poster, source metadata, unique fingerprint, and a DB-guarded owner/source distinction. Visitor-authored events still require an owned stored poster before publication; authenticated clients cannot forge or modify source records. Security-definer trigger EXECUTE remains revoked from anon/authenticated.
- Added `scripts/import-festivals.mjs` / `npm run import:festivals`: dry-run by default, explicit service key plus matching project ref for writes, strict metadata/completeness/date/coordinate checks, dedupe and province grouping, preserves hidden/deleted state on refresh. A repeated live import added zero records and refreshed 64. Source has no stable row ID: changes to title/start/venue may produce a new row, and absent upstream rows are not deleted. No scheduled sync is configured; manual rerun is needed for additions/changes. Imported events that end are excluded automatically from explorer, source region view and sitemap in Seoul time; direct detail remains accessible.
- Added source/provider/reference date on details, no-image fallback, live data in lists/regions/sitemap, and minimal chrome on region pages. Public-data dates/coordinates are supplied by the provider and may be stale; users are directed to official information. This dataset does not include poster images. `README.md` documents manual operation and credentials handling.
- Verification: production build/TypeScript, seven unit tests, smoke tests, repeat import, public HTTP search/region/detail/source/placeholder/sitemap checks, and full live integration including forged-source denial, expired-source exclusion, poster/owner safeguards, reports and cleanup passed. One initial expiry assertion incorrectly matched the search term echoed in the input; changed it to inspect the event ID and reran successfully. SQL confirmed 64 published source records, 0 fixture events/visitors, and no API-role trigger EXECUTE. Browser visual QA was not run because the browser host was unavailable in prior attempts. Site deployment and automatic periodic collection remain to be set up.

## 2026-11-04 - Homepage country selector

- Added a centered native country select below the festiva masthead and above the globe. Currently offers 대한민국, the only implemented country route. Selection invokes the same fullscreen globe zoom as the Korea marker, with direct navigation fallback if canvas initialization fails. Country selector fades alongside the masthead during zoom.
- Reduced responsive globe bounds to accommodate the selector within the initial viewport and added visible keyboard focus for selects.
- Files: `src/components/globe.tsx`, `src/app/globals.css`. Verification: production build including TypeScript passed; browser playback remains unverified due to the previously unavailable browser host. No deployment or database changes.

## 2026-11-04 - Full viewport globe zoom

- Korea navigation now promotes the globe canvas to a fixed viewport overlay during the 850ms zoom instead of clipping drawing at the homepage globe box. Captures the existing screen center/radius before promotion to avoid a first-frame jump; rotates toward Korea, interpolates to the viewport center and scales far enough to cover the viewport, including wide screens. Masthead fades during transition, while the globe wrapper keeps its layout space.
- Reduced-motion navigation still skips animation. ResizeObserver updates overlay resolution on viewport changes; animation and overlay classes are cleaned on unmount. Existing destination reveal and ordinary/modified link navigation remain.
- Also retained the user's restored decorative marks and icon-only search button from the preceding small visual edits.
- Files: `src/components/globe.tsx`, `src/app/globals.css`. Verification: production build including TypeScript passed. Browser host was unavailable in the previous check; animation playback/fullscreen visual QA remains unverified. No deployment or database changes.

## 2026-11-04 - Centered Korea explorer and globe transition

- Shared centered `MinimalMasthead` (festiva and icon-only upload link) between `/` and `/korea`; Korea adds a round home/back link. Both omit the old shared menu/footer. Other routes retain existing chrome.
- Korea order: centered search, SOUTH KOREA / 대한민국, centered region filters, equal-width map/event columns (also retained on narrow screens; event cards become one column). Removed result headings/counts, subtitle, map help and empty-state actions/descriptions; empty results show only the requested message. Pagination remains available only when needed.
- Korea marker now rotates toward Korea and zooms the actual orthographic projection over 700ms before navigation, with a subtle destination reveal. Honors reduced-motion preferences, cancels animation on unmount, prevents duplicate navigation, and preserves ordinary link behavior for modifier clicks. Map input help remains enabled in event registration.
- Verification: production build/TypeScript, smoke routes, focused HTTP checks for home/Korea/query/region markup and unchanged registration chrome, and `git diff --check` passed. CUA browser host unavailable; visual alignment and animation playback remain unverified. No deployment or database changes.

## 2026-11-04 - Minimal globe homepage

- Replaced the home hero, explanations, event cards and invitation with a centered festiva wordmark, accessible icon-only registration link and large responsive globe. Removed the home database query; `/` now prerenders statically.
- Added pathname-aware `SiteChrome` so home omits the shared header/footer while internal routes keep navigation and footer on initial render and client navigation. Globe keeps drag/keyboard rotation; a projected, keyboard-accessible Korea marker links to `/korea` and hides on the far hemisphere. Removed the normal visible globe caption.
- Files: `src/app/page.tsx`, `src/app/layout.tsx`, `src/app/globals.css`, `src/components/site-chrome.tsx`, `src/components/globe.tsx`.
- Verification: production build (including TypeScript) and `git diff --check` passed. Production HTTP checks passed for minimal home markup, registration/exploration links, internal-route chrome and registration availability. Browser host unavailable, so visual/mobile/click QA remains unverified. No deployment performed; changes are in the local Next.js project.

## 2026-11-04 - Connected no-signup Supabase event workflows

- Product behavior: anyone can register without signup, email, password or SMTP. Anonymous visitor identity is created lazily on the first write and stored in cookies; author management is limited to that browser. Browser-side session creation uses a cross-tab lock and preserves Supabase's IP rate limit. Server actions verify the visitor and retain a no-JS-transport fallback. No public login/signup/logout routes remain.
- Applied five migrations under `supabase/migrations/`: final tables `visitors`, `events`, `event_images`, `reports`, `extraction_jobs`; `event_regions` is a security-invoker view. Enabled RLS everywhere, owner-only draft/edit policies, public published reads, immutable event identities, admin-only moderation, unique reports and server-only AI writes. Supabase anonymous sessions enabled; email verification was not disabled and no custom SMTP/email template was configured.
- Created private `event-posters` bucket (JPG, <=10MB). Upload paths are visitor/event scoped, image links must reference an uploaded file owned by the author, and publication requires a real poster. App resizes uploads, validates server-side file signature/fields, replaces old files and issues 5-minute signed URLs. Previously issued image URLs/cached content can outlive unpublication until expiry. Deletes are soft deletes.
- Connected home/search/pagination/region pages/public detail/sitemap and my-event create/edit/preview/publish/unpublish/delete to the real database. Added report submission and privileged `/admin` controls. No administrator visitor was assigned persistently. Public concept samples and unused SVG posters removed. Legacy local drafts remain available at `/me/local-drafts` and can be imported via the registration form.
- Added generated Supabase types, Zod validation, cookie refresh in the request proxy, Korean route decoding/canonical redirects and conditional Event JSON-LD. Removed global streaming loading boundary so missing/private records return actual 404 responses. Removed obsolete signup UI code. AI extraction remains intentionally unconnected.
- Permissions: security review found default API-role EXECUTE grants survived the initial PUBLIC revoke; migration 005 explicitly revoked anon/authenticated access to all three SECURITY DEFINER trigger functions. SQL verified those privileges false. Anonymous-policy advisories are expected for the requested no-signup product; do not disable anonymous access to silence them.
- Verification: final `npm run build`, `npm run typecheck`, seven `npm test` cases, `npm run check:supabase`, `npm run test:smoke` and `npm run test:integration` passed. Live integration exercised multipart server actions, automatic visitor cookies, isolated drafts, foreign edits/identity/path/MIME rejection, real poster reads, publication, SSR/JSON-LD/search/region/sitemap, Korean URLs, image replacement metadata cleanup, unpublication, reporting/deduplication/privacy, role escalation prevention, admin hiding and soft deletion. All synthetic users/events/files were cleaned. A SQL check confirmed no fixture rows/objects remained before the last successful repeat; final repeat cleanup also succeeded.
- Verification limit: CUA browser host remains unavailable; no visual/click/mobile QA. The live HTTP/DB tests cover the complete server workflows. Final local test server stopped after verification. README documents operation, anonymous ownership limitations and live-test credentials (never stored in the repository).
- Next: actual poster AI extraction, optional recoverable edit links if cross-device editing is desired, visual QA and hosting/domain setup. Public deployment and real event seeding were not performed.

## 2026-11-04 - Removed obsolete prototype files

- Moved the entire obsolete `dist/` prototype (19 files: old HTML/JS/CSS, vendored scripts/licenses, duplicate maps/posters and unused JPGs), workspace-root `festiva-release.tar.gz`, `.next/` and `tsconfig.tsbuildinfo` to the Windows Recycle Bin. Verified exact absolute targets were inside the workspace and were not reparse points. Initial recursive permanent-delete command was blocked by execution policy; used recoverable recycling instead.
- Kept the Next.js source, active `public/assets/`, dependencies/lockfile, tests, `.env.local`, Supabase clients and external MCP credentials. No remote services, browser draft data or deployed versions were changed.
- Removed the stale static `dist` deployment target from `.openai/hosting.json` while preserving its existing Sites identity. Updated README and TypeScript exclusions; added `dist/` to ignore rules to prevent reintroducing generated legacy output.
- Verification: no live-source references to removed assets/paths; clean `npm run build` (including TypeScript), `npm test` (4 cases), `npm run test:smoke`, `npm run check:supabase` and `git diff --check` passed. Build/type caches were regenerated by validation and remain ignored. Local smoke-test server stopped after verification.

## 2026-11-04 - FESTIVA Supabase and MCP bootstrap completed

- Explicit user approval: pause `jjak-gido` to free a slot. Verified target identity before POST pause; confirmed it reached INACTIVE. No data deletion, billing upgrade or changes to the other existing projects.
- Created dedicated Free project `festiva`, ref `mgkocrlncpomhdaoxxqh`, region `ap-northeast-2` (Seoul), ACTIVE_HEALTHY. Database password is stored only in the user-local provisioning record outside the repository.
- App: wrote ignored `.env.local` with the project URL and publishable key only. Added `@supabase/supabase-js`, `@supabase/ssr`, browser/server config helpers in `src/lib/supabase/` and `npm run check:supabase`. No tables, buckets, sign-in flow or public submission behavior have been implemented; local drafts remain local. Future auth requires proxy session refresh.
- MCP: registered `supabase_festiva` in user Codex configuration. Remote HTTP initialize was blocked by Cloudflare 1010; replaced it with the official stdio package 0.15.0 installed under user `.codex/tools/supabase-festiva`. Scope is the FESTIVA project, feature groups database/docs/development/debugging. Private credential is outside the repository and command arguments; no token retained in the MCP config itself.
- Verification: official SDK client completed MCP handshake, listed 11 tools, called `get_project_url` and `list_tables` successfully (empty public schema). Auth settings + SDK initialization + public Data API authentication passed; API-root OpenAPI requires a secret key, so the app check probes the ordinary events endpoint instead and treats PGRST205 as the expected uncreated-table bootstrap state.
- `npm run build` and four `npm test` cases passed. `.env.local` confirmed ignored by Git. Current conversation has no hot-loaded Supabase tools; restart/reopen the app/session to load the saved MCP. Next work: event schema/RLS/storage, login/session refresh, then replace local registration with shared persistence.

## 2026-11-04 - Dedicated Supabase project creation attempted

- User approved creating a separate FESTIVA Supabase project. Existing Management API authentication was verified without copying credentials into this repository.
- Organization plan is Free; Seoul (`ap-northeast-2`) is available. Requested project name `festiva` with the smallest default instance and a generated database password.
- Supabase rejected creation with HTTP 400: organization owner has reached the two-active-free-project limit. No FESTIVA project was created. Existing projects, billing, data and pause states were not changed.
- Current account projects: `jjak-gido` active, `church-checker` coming up, `lukeMCP` inactive. Pausing an already inactive project would not free a slot.
- Next: User must identify an existing active project that may be paused, or explicitly choose a paid-plan path. Then create FESTIVA, verify readiness, configure app credentials and project-scoped MCP. Supabase plugin connection remains unconfirmed; no Supabase tools are exposed in this chat.

## 2026-11-04 - Next.js frontend foundation

- Summary: Added Next.js 16.4.5 / React 19.3.1 / TypeScript App Router at the repository root. Preserved the original `dist/` prototype and existing Sites identity/configuration; no deployment or backend changes.
- UI: React Canvas globe, Korea SVG map, search/region filters, linked region/event detail pages, poster-first registration, local draft preview/edit/delete, responsive layout, loading/error/404 states. Real AI extraction, authentication, shared persistence and publishing remain explicitly unavailable in the UI.
- Data: `src/lib/events.ts` defines event types and four clearly marked illustrative samples with no fabricated dates. `src/lib/drafts.ts` uses a new `festiva-event-drafts-v2` key, compresses uploads to max 1200px JPEG, handles storage failures and leaves legacy browser data untouched.
- SEO: Server-rendered event content, canonical metadata and pre-render redirects via `src/proxy.ts`, robots/sitemap. Samples are noindex and excluded from sitemap; verified real data and conditional Event structured data are future work. Set `NEXT_PUBLIC_SITE_URL` before public deployment.
- Key files: package/lock/TypeScript/Next config, `src/app/`, `src/components/`, `src/lib/`, `src/proxy.ts`, `public/assets/`, `scripts/`, `.env.example`, README.
- Verification: `npm run build`, `npm run typecheck`, `npm run test:smoke` and `npm test` (4 storage/upload validation cases) passed. Smoke checks cover production routes/assets, server HTML, canonical redirects, sample noindex, invalid-route 404 and sitemap exclusions. Geographic bounds/projection were also checked against the Korea data.
- Verification limit: Browser access host unavailable; Windows fallback repeatedly rejected the current Whale window binding. No visual, mobile viewport, pointer or upload/save UI verification was completed. Initial uncached page-render redirect returned a duplicated Location through fetch; moving redirects to the request proxy resolved the production smoke check.
- Next: Browser QA, Supabase Auth/Database/Storage, server-only extraction API, venue search, real verified events and Next.js-compatible hosting. The existing `.openai/hosting.json` still serves only the legacy `dist/`, as documented.

## 2026-10-21 - Edge-to-edge posters and flipping detail

- Summary: Added a white/blue visual theme, edge-to-edge portrait poster grid, hover/focus title overlays and native title tooltip. Poster selection animates a front/back card from its source bounds into a centered dialog; the final view contains only festival name and description plus close control. Escape/backdrop dismissal and reduced-motion fallback are retained.
- Registration: Header add action now enters map location selection (land click or existing region marker), then opens a single-image/name/description form. Coordinates are derived from the SVG map transform, not typed. Local storage and the existing records are preserved; no Supabase connection or shared edits are implemented.
- Assets: Four clearly labeled FESTIVA concept/sample SVG posters replace illustrative photos in seed cards; not official festival artwork.
- Verification: Browser verified blue globe, zero grid gap, text-only dialog with zero images/links after flip, map-marker click/keyboard filtering, location-first registration form, and 390px mobile dialog. Node syntax and static form/asset checks passed. Images after upload still use the existing JPEG compression implementation.
- Notes: Server storage/login and collaborative editing require the future Supabase integration. Detail deliberately omits the previous local delete action to respect the name/description-only design. Existing stored records still load.

## 2026-10-21 - Korea-first minimal explorer

- Summary: Replaced the globe.gl/WebGL UI with a Canvas orthographic globe using d3-geo; home has only branding, add button, search, globe. Korea selection animates into a left SVG map and right thumbnail/name grid. Added local festival registration, photo resizing, search, region selection, detail and deletion.
- Performance: Initial HTML/CSS/JS/world data is 237,211 bytes uncompressed. Removed 1.77MB globe.gl bundle and 488KB country source from deployment. Vendored d3-array + d3-geo total 53,533 bytes; compact world data 149,482 bytes. Korea geometry (5,997 bytes), festival records and local thumbnails load only on entry. No external font or runtime CDN requests; drawing runs only on input/transition/resize, DPR capped at 1.75.
- Verification: Local HTTP 200; Node syntax and geographic hit/inverse-coordinate, asset, sanitization and search checks passed. Browser verified desktop globe, Korea grid, detail modal, search, registration, reload persistence, deletion and keyboard region selection. Mobile 390x844 layout inspected; fixed collapsed map margins. Added transparent pin hit areas after mouse selection inspection; final pointer change covered by source review, browser session ended before recheck.
- Notes: Registration is browser-local only, explicitly disclosed; no shared backend. Four Korean demo festivals retain typical months and illustrative photos. World geometry Natural Earth 110m; Korea Natural Earth 50m from https://github.com/nvkelso/natural-earth-vector . d3 licenses included. Previous bookmark data is untouched but no longer surfaced in minimal UI.

## 2026-10-21 - FESTIVA globe festival explorer

- Summary: Built a Korean responsive festival explorer with an interactive globe, clickable Natural Earth country boundaries, animated country/region focus, georeferenced region pins, thumbnail cards, detail dialogs, month/theme filters, and browser-local bookmarks.
- Files: dist/index.html, dist/style.css, dist/app.js, dist/assets/*, .openai/hosting.json.
- Verification: Node syntax check passed. Data/filter checks passed for 18 unique festivals, coordinate bounds, country/region/month/theme and saved views. Local HTTP returned 200. In-app browser timed out; visual/WebGL/animation QA remains unverified.
- Notes: Prototype uses representative venue coordinates, typical months, and illustrative Unsplash photos, explicitly disclosed in UI. No live festival feed, verified yearly schedules, accounts, or backend. globe.gl 2.45.0 and Natural Earth geometry are vendored. Google Fonts and images need internet access. Primary globe.gl API reference: https://github.com/vasturiano/globe.gl .
