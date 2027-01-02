import type { Locale } from "./i18n";

export type QuizText = Record<Locale, string>;
export type Choice = { id: string; label: QuizText };
export type QuizQuestion = { id: string; prompt: QuizText; answer: Choice; options: Choice[]; explanation: QuizText; destination: string; reference?: QuizText };
export type QuizKind = "country" | "bible";
export const quizText = (ko: string, en: string, zh: string): QuizText => ({ ko, en, "zh-TW": zh });

export function quizDay(now = new Date()) {
  return new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Seoul", year: "numeric", month: "2-digit", day: "2-digit" }).format(now);
}

function random(seed: string) {
  let state = 2166136261;
  for (const ch of seed) state = Math.imul(state ^ ch.charCodeAt(0), 16777619);
  return () => { state = (Math.imul(state, 1664525) + 1013904223) >>> 0; return state / 4294967296; };
}

export function dailySelection<T>(pool: readonly T[], seed: string, count = 5): T[] {
  const rand = random(seed);
  const result = [...pool];
  for (let i = result.length - 1; i > 0; i--) { const j = Math.floor(rand() * (i + 1)); [result[i], result[j]] = [result[j], result[i]]; }
  return result.slice(0, Math.max(0, count));
}

export function scoreQuiz(questions: readonly QuizQuestion[], answers: readonly string[]): number {
  return questions.reduce((sum, q, i) => sum + Number(answers[i] === q.answer.id), 0);
}

// City/country relationships are stable facts. The linked LukeMap destination is the
// country/region that contains that city, not an assertion about a particular festival.
const cities = [
  ["kr", "서울", "Seoul", "首爾", "한국", "South Korea", "韓國", "/korea"],
  ["jp", "도쿄", "Tokyo", "東京", "일본", "Japan", "日本", "/japan"],
  ["tw", "타이베이", "Taipei", "臺北", "대만", "Taiwan", "臺灣", "/taiwan"],
  ["fr", "파리", "Paris", "巴黎", "프랑스", "France", "法國", "/france"],
  ["th", "방콕", "Bangkok", "曼谷", "태국", "Thailand", "泰國", "/thailand"],
  ["ph", "마닐라", "Manila", "馬尼拉", "필리핀", "Philippines", "菲律賓", "/philippines"],
  ["us", "뉴욕", "New York", "紐約", "미국", "United States", "美國", "/usa"],
  ["gb", "런던", "London", "倫敦", "영국", "United Kingdom", "英國", "/uk"],
  ["de", "베를린", "Berlin", "柏林", "독일", "Germany", "德國", "/germany"],
  ["vn", "하노이", "Hanoi", "河內", "베트남", "Vietnam", "越南", "/vietnam"],
] as const;
export function countryQuiz(day: string): QuizQuestion[] {
  const options = cities.map(c => ({ id: c[0], label: quizText(c[4], c[5], c[6]) }));
  return dailySelection(cities, "country:" + day).map(c => {
    const answer: Choice = { id: c[0], label: quizText(c[4], c[5], c[6]) };
    const other = dailySelection(options.filter(o => o.id !== answer.id), day + c[0], 3);
    return { id: c[0], prompt: quizText(c[1] + "은(는) 어느 나라·지역에 있을까요?", "Where is " + c[2] + " located?", c[3] + "位於哪個國家或地區？"), answer,
      explanation: quizText(c[1] + "은(는) " + c[4] + "의 도시예요. 축제 지도에서 이 나라의 행사를 찾아보세요.", c[2] + " is a city in " + c[5] + ". Discover events on its festival map.", c[3] + "是" + c[6] + "的城市。來節慶地圖探索當地活動吧。"),
      destination: c[7], options: dailySelection([answer, ...other], "options:" + day + c[0], 4) };
  });
}

type Journey = { slug: string; stops: { name: QuizText; text: QuizText; source: string; ref: string }[] };
const scenes = [
 ["jesus", 0], ["jesus", 1], ["jesus", 2], ["jesus", 3], ["jesus", 5],
 ["paul-1", 0], ["paul-1", 1], ["paul-1", 2], ["paul-1", 6],
 ["paul-2", 2], ["paul-2", 3], ["paul-2", 5], ["paul-2", 6],
 ["paul-3", 1], ["paul-3", 4], ["paul-3", 5],
] as const;
export function bibleQuiz(day: string, journeys: readonly Journey[]): QuizQuestion[] {
  const pool = scenes.flatMap(([slug, index]) => {
    const stop = journeys.find(j => j.slug === slug)?.stops[index];
    return stop ? [{ id: slug + ":" + index, stop, slug, index }] : [];
  });
  return dailySelection(pool, "bible:" + day).map(({ id, stop, slug, index }) => {
    const answer = { id, label: stop.name };
    // Avoid equivalent names (e.g. Antioch in multiple journeys).
    const seen = new Set([stop.name.en]);
    const other = dailySelection(pool, day + id, pool.length).flatMap(c => {
      if (seen.has(c.stop.name.en)) return [];
      seen.add(c.stop.name.en); return [{ id: c.id, label: c.stop.name }];
    }).slice(0, 3);
    return { id, prompt: stop.text, answer, explanation: quizText(
      "이 장면의 장소는 " + stop.name.ko + "입니다. 성경 지도에서 여정을 읽어 보세요.",
      "This scene takes place in " + stop.name.en + ". Explore the journey on the Bible map.",
      "這個場景位於" + stop.name["zh-TW"] + "。在聖經地圖中探索這段旅程。"),
      reference: stop.source.startsWith("acts/") ? quizText("사도행전 " + stop.ref, "Acts " + stop.ref, "使徒行傳 " + stop.ref) : stop.source.startsWith("mark/") ? quizText("마가복음 " + stop.ref, "Mark " + stop.ref, "馬可福音 " + stop.ref) : quizText("누가복음 " + stop.ref, "Luke " + stop.ref, "路加福音 " + stop.ref),
      destination: "/church/journeys/" + slug + "#map-" + (index + 1), options: dailySelection([answer, ...other], "options:" + day + id, 4) };
  });
}
