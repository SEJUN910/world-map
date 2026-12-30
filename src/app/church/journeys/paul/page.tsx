import { BrandSwitch } from "@/components/brand-switch";
import { StructuredData } from "@/components/structured-data";
import { CHURCH_HOME, churchBrand } from "@/lib/churches";
import { getLocale, getTranslations } from "@/lib/i18n/server";
import { paulGuide, paulRoutes, mapPath, stopHash } from "@/lib/journey-index";
import { absoluteUrl, breadcrumbJsonLd, localizedPath, pageMetadata } from "@/lib/seo";

export const dynamic = "force-dynamic";
const { name, intro, path, updated } = paulGuide;
const scripture = "https://bible.usccb.org/bible/";
const chapters = Array.from(new Set(paulRoutes.flatMap(j => j.stops.map(s => s.source))));

export async function generateMetadata() {
  const locale = await getLocale();
  const brand = churchBrand(locale);
  return pageMetadata({ title: name[locale] + " | " + brand, description: intro[locale], path, locale, brand });
}

export default async function PaulGuide() {
  const [locale, t] = await Promise.all([getLocale(), getTranslations()]);
  const tr = (ko: string, en: string, zh: string) => ({ ko, en, "zh-TW": zh })[locale];
  const title = name[locale];
  const crumbs = [{ name: churchBrand(locale), path: CHURCH_HOME }, { name: t("세계 개신교 연표"), path: "/church/history" },
    { name: tr("성경 지도", "Bible maps", "聖經地圖"), path: "/church/journeys" }];
  const book = tr("사도행전", "Acts", "使徒行傳");
  const readings = [
    { range: "13:1–14:28", text: tr(
      "바나바와 바울이 떠난 안디옥은 수리아에 있습니다. 키프로스를 지나 버가에서 내륙으로 올라가 만나는 안디옥은 비시디아에 있는 다른 도시입니다. 더베에서 돌아설 때 두 사람은 앞서 들른 도시의 제자들을 다시 찾아갑니다.",
      "Barnabas and Paul set out from Antioch in Syria. After crossing Cyprus, they travel inland from Perga to a different Antioch, in Pisidia. Turning back at Derbe, they retrace their steps to visit the disciples again.",
      "巴拿巴與保羅從敘利亞的安提阿出發，橫越塞浦路斯，再由別加進入內陸，來到另一座城彼西底的安提阿。他們從特庇折返，重訪沿途各城的門徒。") },
    { range: "15:36–18:22", text: tr(
      "실라와 떠난 바울에게 루스드라에서 디모데가 합류합니다. 드로아에서 배를 타고 마케도니아로 건너간 일행은 빌립보의 강가에서 루디아를 만납니다. 고린도를 떠난 뒤에는 에베소에 잠시 들렀다가 가이사랴를 거쳐 안디옥으로 돌아갑니다.",
      "Paul leaves with Silas and Timothy joins them at Lystra. They sail from Troas to Macedonia and meet Lydia by a river in Philippi. After Corinth, Paul visits Ephesus briefly and returns to Antioch by way of Caesarea.",
      "保羅與西拉出發，提摩太在路司得加入。他們從特羅亞渡海到馬其頓，在腓立比河邊遇見呂底亞。離開哥林多後，保羅短暫停留以弗所，再經凱撒利亞返回安提阿。") },
    { range: "18:23–21:19", text: tr(
      "이번에는 내륙을 거쳐 에베소에 도착한 바울이 두란노 강당에서 두 해 동안 가르칩니다. 이후 마케도니아와 그리스를 거쳐 돌아오는 길에는 에베소 장로들을 밀레도로 불러 작별합니다. 마지막 구간은 두로와 가이사랴를 거쳐 예루살렘으로 이어집니다.",
      "This time Paul reaches Ephesus overland and teaches for two years in the hall of Tyrannus. On his return from Macedonia and Greece he sends for the elders of Ephesus to meet him in Miletus. From there the route leads through Tyre and Caesarea to Jerusalem.",
      "這次保羅經內陸來到以弗所，在推喇奴的講堂教導兩年。從馬其頓和希臘回程時，他請以弗所的長老到米利都道別，再經推羅和凱撒利亞前往耶路撒冷。") },
  ];
  const repeated = [
    { city: "Lystra", text: tr("치유 이야기에서 디모데의 합류까지", "Healing and a new companion", "醫治與同行者") },
    { city: "Philippi", text: tr("루디아와의 만남과 귀항길의 출발", "Meeting Lydia and sailing on the return trip", "遇見呂底亞與回程啟航") },
    { city: "Ephesus", text: tr("짧은 방문에서 두 해의 강의로", "From a brief visit to two years of teaching", "從短暫停留到兩年的教導") },
  ];
  const link = (slug: string) => localizedPath(mapPath(slug), locale);
  return <main id="main" className="church-home history-story">
    <StructuredData value={breadcrumbJsonLd([...crumbs, { name: title, path }], locale)} />
    <StructuredData value={{ "@context": "https://schema.org", "@type": "Article", headline: title,
      description: intro[locale], inLanguage: locale, url: absoluteUrl(localizedPath(path, locale)),
      dateModified: updated, citation: chapters.map(chapter => scripture + chapter) }} />
    <header className="home-masthead church-home__masthead"><BrandSwitch current="church" /></header>
    <nav className="church-crumbs" aria-label={t("위치")}>
      {crumbs.map(c => <a key={c.path} href={localizedPath(c.path, locale)}>{c.name} › </a>)}<span>{title}</span>
    </nav>
    <article className="church-history" lang={locale}>
      <header className="story-intro"><h1>{title}</h1><p>{intro[locale]}</p></header>
      <p className="journey-note">{tr("주요 장소만 본문 순서로 골랐습니다. 지명을 누르면 해당 여정의 지도에서 열립니다.", "Selected stops appear in narrative order. Choose a place to open it on its map.", "依經文順序選列主要地點，點選地名即可在各次旅程地圖中查看。")}</p>
      <div className="paul-routes">{paulRoutes.map((route, i) => <section key={route.slug}>
        <span className="church-timeline__year">{book} {readings[i].range}</span>
        <h2><a href={link(route.slug)}>{route.name[locale]} →</a></h2>
        <p>{readings[i].text}</p>
        <ol>{route.stops.map((stop, n) => <li key={stop.ref}>
          <a href={link(route.slug) + stopHash(n)}>{stop.name[locale]}</a>
        </li>)}</ol>
      </section>)}</div>
      <section className="paul-return">
        <h2>{tr("같은 도시에서 무슨 일이 달라졌을까?", "What changed on a second visit?", "再訪同一城市有何不同？")}</h2>
        {repeated.map(({ city, text }) => {
          const visits = paulRoutes.flatMap(route => route.stops.flatMap((stop, i) =>
            stop.name.en === city ? [{ route, stop, i }] : []));
          return <div key={city}>
            <h3>{visits[0].stop.name[locale]} · {text}</h3>
            {visits.map(({ route, stop, i }) => <p key={route.slug}>
              <a href={link(route.slug) + stopHash(i)}>{route.name[locale]}</a> · {stop.text[locale]}{" "}
              <a href={scripture + stop.source}>{book} {stop.ref}</a>
            </p>)}
          </div>;
        })}
      </section>
      <footer className="story-sources"><h2>{t("출처")} · USCCB</h2>
        <div className="paul-chapters">{chapters.map(chapter => <a key={chapter} id={"church-source-" + chapter.split("/")[1]}
          href={scripture + chapter}>{book} {chapter.split("/")[1]}</a>)}</div>
      </footer>
    </article>
  </main>;
}
