import journeys from "../../content/church-history/journeys.json";
import type { Locale } from "./i18n";

export const paulGuide = {
  path: "/church/journeys/paul", updated: "2026-12-29",
  name: {
    ko: "바울의 1·2·3차 전도여행 지도와 경로 비교",
    en: "Paul’s three missionary journeys compared, with maps",
    "zh-TW": "保羅三次宣教旅程地圖與路線比較",
  },
  intro: {
    ko: "키프로스를 지난 첫 여행, 에게해를 건넌 두 번째 여행, 에베소에 오래 머문 세 번째 여행을 비교합니다. 같은 도시를 다시 찾은 장면을 사도행전에서 나란히 읽어 보세요.",
    en: "Compare the crossing of Cyprus, the voyage across the Aegean and the long stay in Ephesus. Read the episodes in Acts side by side to see what changed when Paul returned to a city.",
    "zh-TW": "第一次橫越塞浦路斯，第二次渡過愛琴海，第三次長住以弗所。對照使徒行傳，看看保羅重訪同一城市時發生了什麼變化。",
  },
};

export const paulRoutes = journeys.filter(j => /^paul-[123]$/.test(j.slug));
export const mapPath = (slug: string) => "/church/journeys/" + slug;
export const stopHash = (index: number) => "#map-" + (index + 1);
export const mapEntries = journeys.map(j => ({ ...j, path: mapPath(j.slug) }));
export const oldTestament = ["abraham", "jacob", "joseph", "exodus", "david"];

export function stopReference(stop: { source: string; ref: string }, locale: Locale) {
  const tr = (ko: string, en: string, zh: string) => ({ ko, en, "zh-TW": zh })[locale];
  const books: Record<string, string> = {
    genesis: tr("창세기", "Genesis", "創世記"),
    "1samuel": tr("사무엘상", "1 Samuel", "撒母耳記上"), "2samuel": tr("사무엘하", "2 Samuel", "撒母耳記下"),
    acts: tr("사도행전", "Acts", "使徒行傳"), mark: tr("마가복음", "Mark", "馬可福音"), luke: tr("누가복음", "Luke", "路加福音"),
    exodus: tr("출애굽기", "Exodus", "出埃及記"), numbers: tr("민수기", "Numbers", "民數記"),
    deuteronomy: tr("신명기", "Deuteronomy", "申命記"),
  };
  return stop.source.includes("/") ? books[stop.source.split("/")[0]] + " " + stop.ref : stop.ref;
}

// Only explicitly shared locations are linked. Nearby coordinates can refer
// to different sites, and some scenes have no coordinates at all.
const sharedPlaces: Record<string, string> = {
  "베들레헴": "a112427", "예루살렘": "a15257a",
  "수리아 안디옥": "syrian-antioch", "루스드라": "lystra", "빌립보": "philippi",
  "드로아": "troas", "에베소": "ephesus",
};
function placeId(stop: typeof mapEntries[number]["stops"][number]) {
  return "geo" in stop && stop.geo ? stop.geo.split("/ancient/")[1]?.split("/")[0] : sharedPlaces[stop.name.ko];
}
export function relatedStops(slug: string, stop: typeof mapEntries[number]["stops"][number]) {
  const place = placeId(stop);
  if (!place) return [];
  return mapEntries.flatMap(entry => {
    if (entry.slug === slug) return [];
    const index = entry.stops.findIndex(other => placeId(other) === place);
    return index < 0 ? [] : [{ entry, index }];
  });
}

function normalize(text: string) {
  return text.normalize("NFKC").toLowerCase().replace(/[\s’'·-]/gu, "");
}
export const topics: Record<string, string> = {
  abraham: "아브라함 아브람 사래 롯 이집트 애굽 네게브 Abraham Abram Sarai Egypt 亞伯拉罕 亞伯蘭 撒萊 埃及",
  jacob: "야곱 이스라엘 라헬 에서 얍복강 사닥다리 씨름 Jacob Israel Rachel Esau Jabbok 雅各 以色列 拉結 以掃 雅博",
  joseph: "요셉 이집트 애굽 바로 총리 고센 Joseph Egypt Pharaoh Goshen 約瑟 埃及 法老 歌珊",
  david: "다윗 골리앗 사무엘상 사무엘하 다윗성 David Goliath 1 Samuel 2 Samuel 大衛 歌利亞 撒母耳記上 撒母耳記下",
};
const index = mapEntries.map(j => {
  const names = j.stops.flatMap(s => [...Object.values(s.name), s.ref]);
  const topic = j.slug.startsWith("paul-") ? "사도행전 바울전도여행 Acts Paul 保羅 使徒行傳" :
    j.slug === "jesus" ? "예수님 복음서 가버나움 Jesus Gospels 耶穌 福音書" :
    j.slug === "exodus" ? "모세 오경 출애굽기 민수기 신명기 이집트 애굽 광야 홍해 시내산 출애굽경로 Moses Exodus Egypt Sinai Numbers Deuteronomy Red Sea 摩西 出埃及記 紅海 民數記 申命記 西奈山" :
    j.slug === "korea" ? "한국교회사 한국기독교 한국선교사 한국개신교" : "";
  const type = j.stops[0].source.includes("/") ? "성경지도 Bible map 聖經地圖" : "";
  const book = j.stops[0].source.startsWith("genesis/") ? "창세기 Genesis 創世記" : "";
  const testament = type && (oldTestament.includes(j.slug) ? "구약성경 Old Testament 舊約聖經" : "신약성경 New Testament 新約聖經");
  return { entry: j, terms: [topic, topics[j.slug] ?? "", book, testament, type, ...names, ...Object.values(j.name), ...Object.values(j.intro)].map(normalize) };
});
export function findMaps(query: string) {
  const words = query.trim().split(/\s+/).map(normalize).filter(Boolean);
  if (!words.length) return [];
  return index.filter(({ terms }) => words.every(word => terms.some(value => value.includes(word)))).map(hit => hit.entry);
}

export function countryMap(iso: string, locale: Locale) {
  const slug = ({ kr: "korea", jp: "korea", de: "reformation", cz: "reformation", ch: "reformation",
    gb: "reformation", nl: "traditions", us: "traditions" } as Record<string, string>)[iso];
  const map = mapEntries.find(j => j.slug === slug);
  if (!map) return;
  const index = iso === "jp" ? map.stops.findIndex(s => s.name.en === "Yokohama")
    : map.stops.findIndex(s => s.source.startsWith(iso + "-"));
  if (index < 0) return;
  const stop = map.stops[index];
  return { path: map.path, hash: stopHash(index), place: stop.name[locale], name: map.name[locale], text: stop.text[locale] };
}
