"use client";
// LukeMap Church country page (.omc/plans/christian-map.md): a list panel with two tabs
// (역사·이슈, 교회 찾기) beside a map of Protestant churches, laid out like a LukeMap
// country page. Churches come from /api/churches (OpenStreetMap + approved requests).
import Link from "next/link";
import { Flag } from "./flag";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useRef, useState } from "react";
import type { GeoJSONSource, Map as MapLibreMap } from "maplibre-gl";
import type { FeatureCollection, Geometry } from "geojson";
import { countries } from "@/lib/countries";
import { CHURCH_COUNTRIES, CHURCH_HOME, CHURCH_PATHS, DENOMINATIONS, DENOMINATION_LABELS, churchBrand, churchFromRow, kmBetween, type Church, type ChurchCountry, type ChurchRow, type Denomination } from "@/lib/churches";
import type { ChurchHistory } from "@/lib/church-history-meta";
import { directionsLinks } from "@/lib/event-actions";
import { BASEMAP_BACKGROUND, BASEMAP_GLYPHS, BASEMAP_SOURCE, LOCAL_IDEOGRAPH_FONTS, basemapLayers, basemapSource, fadeOut } from "@/lib/map-style";
import { localizedPath } from "@/lib/seo";
import { formatDistance } from "@/lib/nearby";
import { useAccount } from "./account-provider";
import { AccountDialog } from "./account-control";
import { BrandSwitch } from "./brand-switch";
import { ChurchHistoryView } from "./church-history-view";
import { ChurchRequestDialog } from "./church-request-dialog";
import { useTranslations } from "./language-provider";
import { SelectChip } from "./select-chip";

export type ChurchTab = "history" | "churches";
type View = { bounds: [number, number, number, number]; center: { latitude: number; longitude: number } };
const BLUE = "#1f5fd1", INK = "#222222";
const PAGE = 40;
const BACK_ICON = <svg viewBox="0 0 24 24" width="20" height="20" fill="none" aria-hidden="true"><path d="m14 6-6 6 6 6M8 12h11" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" /></svg>;
const squash = (text: string) => text.toLowerCase().replace(/\s+/g, "");

export function ChurchExplorer({ country, history, initialTab, at }: { country: ChurchCountry; history: ChurchHistory | null; initialTab: ChurchTab; at: { latitude: number; longitude: number } | null }) {
  const { t, locale } = useTranslations();
  const router = useRouter();
  const { account } = useAccount();
  const member = !!account && !account.anonymous;
  const [tab, setTab] = useState<ChurchTab>(initialTab);
  const [churches, setChurches] = useState<Church[] | null | "failed">(null);
  const [query, setQuery] = useState("");
  const [denomination, setDenomination] = useState<Denomination | "">("");
  const [region, setRegion] = useState("");
  const [view, setView] = useState<View | null>(null);
  const [selected, setSelected] = useState<string | null>(null);
  const [limit, setLimit] = useState(PAGE);
  const [request, setRequest] = useState<{ church: Church | null } | null>(null);
  const [login, setLogin] = useState<string | null>(null);
  const opener = useRef<HTMLButtonElement | null>(null);
  const container = useRef<HTMLDivElement | null>(null);
  const map = useRef<MapLibreMap | null>(null);
  const [mapReady, setMapReady] = useState(false);
  const [mapFailed, setMapFailed] = useState(false);
  const list = useRef<HTMLDivElement | null>(null);

  // The tab lives in the URL (?tab=churches), so a link can open the map directly. A reviewer's
  // ?preview=1 (drafts) stays.
  const pickTab = (next: ChurchTab) => {
    setTab(next);
    const preview = new URLSearchParams(window.location.search).get("preview") === "1" ? "1" : undefined;
    window.history.replaceState(window.history.state, "", localizedPath(CHURCH_PATHS[country], locale, { tab: next === "churches" ? "churches" : undefined, preview }));
  };
  // For the map's click handler, which is set up once.
  const pickTabRef = useRef(pickTab);
  useEffect(() => { pickTabRef.current = pickTab; });

  useEffect(() => {
    const controller = new AbortController();
    fetch(`/api/churches?country=${country}`, { signal: controller.signal })
      .then((response) => response.ok ? response.json() as Promise<ChurchRow[]> : Promise.reject(new Error("churches")))
      .then((rows) => setChurches(rows.map(churchFromRow)))
      .catch((error) => { if (!controller.signal.aborted) { console.error(error); setChurches("failed"); } });
    return () => controller.abort();
  }, [country]);

  const all = useMemo(() => Array.isArray(churches) ? churches : [], [churches]);
  const regions = useMemo(() => {
    const counts = new Map<string, number>();
    for (const church of all) if (church.region) counts.set(church.region, (counts.get(church.region) ?? 0) + 1);
    return [...counts].sort((a, b) => b[1] - a[1]);
  }, [all]);
  const denominationCounts = useMemo(() => {
    const counts: Partial<Record<Denomination, number>> = {};
    for (const church of all) if (church.denomination) counts[church.denomination] = (counts[church.denomination] ?? 0) + 1;
    return counts;
  }, [all]);
  // Choices narrow every church; the search matches the name or the address.
  const matching = useMemo(() => {
    const words = squash(query);
    return all.filter((church) => (!denomination || church.denomination === denomination) && (!region || church.region === region)
      && (!words || squash(church.name).includes(words) || (!!church.address && squash(church.address).includes(words))));
  }, [all, denomination, region, query]);
  // The list: what the map shows, nearest to its centre first (a search lists every match).
  const listed = useMemo(() => {
    if (!view) return matching;
    const [west, south, east, north] = view.bounds;
    const shown = query ? matching : matching.filter((church) => church.longitude >= west && church.longitude <= east && church.latitude >= south && church.latitude <= north);
    return shown.map((church) => ({ church, km: kmBetween(view.center, church) })).sort((a, b) => a.km - b.km).map((item) => item.church);
  }, [matching, view, query]);
  useEffect(() => { setLimit(PAGE); }, [denomination, region, query, view]);
  const selectedChurch = useMemo(() => all.find((church) => church.id === selected) ?? null, [all, selected]);
  // The rows on screen; a church picked on the map that sits past them comes first, so its row shows.
  const rows = useMemo(() => {
    const head = listed.slice(0, limit);
    return selectedChurch && !head.includes(selectedChurch) && listed.includes(selectedChurch) ? [selectedChurch, ...head] : head;
  }, [listed, limit, selectedChurch]);

  // ---- The map: land and the country's outline, the detailed basemap, church dots (clustered).
  useEffect(() => {
    if (!container.current) return;
    let disposed = false;
    let instance: MapLibreMap | null = null;
    const controller = new AbortController();
    (async () => {
      const [lib, world] = await Promise.all([
        import("maplibre-gl"),
        fetch("/assets/world.json", { signal: controller.signal }).then((response) => response.ok ? response.json() as Promise<{ t: Geometry["type"]; c: unknown }[]> : Promise.reject(new Error("world"))),
      ]);
      if (disposed || !container.current) return;
      lib.setWorkerUrl(new URL("maplibre-gl/dist/maplibre-gl-worker.mjs", import.meta.url).toString());
      const land: FeatureCollection = { type: "FeatureCollection", features: world.map((feature) => ({ type: "Feature", properties: {}, geometry: { type: feature.t, coordinates: feature.c } as Geometry })) };
      const [west, south, east, north] = countries[country].bounds;
      instance = new lib.Map({
        container: container.current,
        style: {
          version: 8, glyphs: BASEMAP_GLYPHS,
          sources: { land: { type: "geojson", data: land } },
          layers: [
            { id: "space", type: "background", paint: { "background-color": "#dbe8f7" } },
            { id: "land-fill", type: "fill", source: "land", paint: { "fill-color": "#f4f1ea", "fill-opacity": 1 } },
          ],
        },
        ...(at ? { center: [at.longitude, at.latitude] as [number, number], zoom: 16 } : { bounds: [[west, south], [east, north]] as [[number, number], [number, number]], fitBoundsOptions: { padding: 30 } }),
        maxZoom: 18, minZoom: 3, renderWorldCopies: false, attributionControl: false,
        localIdeographFontFamily: LOCAL_IDEOGRAPH_FONTS,
        locale: { "NavigationControl.ZoomIn": t("확대"), "NavigationControl.ZoomOut": t("축소"), "Map.Title": t("교회 지도") },
      });
      map.current = instance;
      instance.dragRotate.disable();
      instance.touchZoomRotate.disableRotation();
      instance.addControl(new lib.NavigationControl({ showCompass: false }), "bottom-right");
      instance.addControl(new lib.AttributionControl({ compact: true }), "bottom-left");
      const report = () => {
        if (!instance) return;
        const bounds = instance.getBounds(), center = instance.getCenter();
        setView({ bounds: [bounds.getWest(), bounds.getSouth(), bounds.getEast(), bounds.getNorth()], center: { latitude: center.lat, longitude: center.lng } });
      };
      instance.on("load", () => {
        if (!instance) return;
        instance.once("idle", () => instance?.getContainer().querySelector(".maplibregl-ctrl-attrib")?.classList.remove("maplibregl-compact-show"));
        try {
          instance.addSource(BASEMAP_SOURCE, basemapSource);
          for (const layer of basemapLayers(locale)) instance.addLayer(layer);
          instance.setPaintProperty("space", "background-color", BASEMAP_BACKGROUND);
          instance.setPaintProperty("land-fill", "fill-opacity", fadeOut(1));
        } catch (error) { console.error(error); }
        instance.addSource("churches", { type: "geojson", data: { type: "FeatureCollection", features: [] }, cluster: true, clusterMaxZoom: 13, clusterRadius: 44 });
        instance.addLayer({ id: "church-clusters", type: "circle", source: "churches", filter: ["has", "point_count"], paint: { "circle-color": BLUE, "circle-opacity": 0.85, "circle-stroke-color": "#ffffff", "circle-stroke-width": 2, "circle-radius": ["step", ["get", "point_count"], 13, 20, 17, 100, 22, 500, 27] } });
        instance.addLayer({ id: "church-cluster-count", type: "symbol", source: "churches", filter: ["has", "point_count"], layout: { "text-field": ["get", "point_count_abbreviated"], "text-font": ["Noto Sans Regular"], "text-size": 12, "text-allow-overlap": true }, paint: { "text-color": "#ffffff" } });
        instance.addLayer({ id: "church-points", type: "circle", source: "churches", filter: ["!", ["has", "point_count"]], paint: { "circle-color": BLUE, "circle-radius": ["interpolate", ["linear"], ["zoom"], 8, 4, 15, 7], "circle-stroke-color": "#ffffff", "circle-stroke-width": 1.5 } });
        instance.addLayer({ id: "church-names", type: "symbol", source: "churches", minzoom: 14, filter: ["!", ["has", "point_count"]], layout: { "text-field": ["get", "name"], "text-font": ["Noto Sans Regular"], "text-size": 12, "text-offset": [0, 1.1], "text-anchor": "top", "text-max-width": 9 }, paint: { "text-color": INK, "text-halo-color": "#ffffff", "text-halo-width": 1.4 } });
        instance.addSource("selected", { type: "geojson", data: { type: "FeatureCollection", features: [] } });
        instance.addLayer({ id: "church-selected", type: "circle", source: "selected", paint: { "circle-color": INK, "circle-radius": 9, "circle-stroke-color": "#ffffff", "circle-stroke-width": 3 } });
        instance.on("click", "church-clusters", (event) => {
          const feature = event.features?.[0];
          const source = instance?.getSource("churches") as GeoJSONSource | undefined;
          if (!feature || !source || feature.geometry.type !== "Point") return;
          const center = feature.geometry.coordinates as [number, number];
          void source.getClusterExpansionZoom(feature.properties?.cluster_id).then((zoom) => instance?.easeTo({ center, zoom: Math.min(zoom + 0.5, 16) }));
        });
        instance.on("click", "church-points", (event) => {
          const id = event.features?.[0]?.properties?.id;
          if (typeof id === "string") { setSelected(id); pickTabRef.current("churches"); }
        });
        for (const layer of ["church-clusters", "church-points"]) {
          instance.on("mouseenter", layer, () => { if (instance) instance.getCanvas().style.cursor = "pointer"; });
          instance.on("mouseleave", layer, () => { if (instance) instance.getCanvas().style.cursor = ""; });
        }
        instance.on("moveend", report);
        report();
        setMapReady(true);
      });
      instance.on("error", (event) => console.warn("map", event.error?.message));
    })().catch((error) => { if (!disposed) { console.error(error); setMapFailed(true); } });
    return () => { disposed = true; controller.abort(); instance?.remove(); map.current = null; };
    // The map is made once per country (the page re-mounts on a country change).
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  // Phones hide the map on the history tab: it gets its size back when it shows again.
  useEffect(() => {
    if (!mapReady) return;
    const frame = requestAnimationFrame(() => map.current?.resize());
    return () => cancelAnimationFrame(frame);
  }, [tab, mapReady]);
  // Dots follow the choices and the search.
  useEffect(() => {
    const source = map.current?.getSource("churches") as GeoJSONSource | undefined;
    if (!mapReady || !source) return;
    source.setData({ type: "FeatureCollection", features: matching.map((church) => ({ type: "Feature", properties: { id: church.id, name: church.name }, geometry: { type: "Point", coordinates: [church.longitude, church.latitude] } })) });
  }, [matching, mapReady]);
  useEffect(() => {
    const source = map.current?.getSource("selected") as GeoJSONSource | undefined;
    if (!mapReady || !source) return;
    source.setData({ type: "FeatureCollection", features: selectedChurch ? [{ type: "Feature", properties: {}, geometry: { type: "Point", coordinates: [selectedChurch.longitude, selectedChurch.latitude] } }] : [] });
  }, [selectedChurch, mapReady]);
  // A shared spot (?at=, e.g. from the admin page): the church there is selected once loaded.
  const placedAt = useRef(false);
  useEffect(() => {
    if (!at || placedAt.current || !all.length) return;
    placedAt.current = true;
    const nearest = all.map((church) => ({ church, km: kmBetween(at, church) })).sort((a, b) => a.km - b.km)[0];
    if (nearest && nearest.km < 0.2) setSelected(nearest.church.id);
  }, [at, all]);
  // A search with few matches: the map shows them all.
  useEffect(() => {
    const instance = map.current;
    if (!mapReady || !instance || !query.trim() || !matching.length || matching.length > 300) return;
    const timer = setTimeout(() => {
      const lngs = matching.map((church) => church.longitude), lats = matching.map((church) => church.latitude);
      instance.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 60, maxZoom: 15, duration: 600 });
    }, 500);
    return () => clearTimeout(timer);
  }, [query, matching, mapReady]);
  // Region choice: the map goes to that region's churches.
  useEffect(() => {
    const instance = map.current;
    if (!mapReady || !instance || !region) return;
    const inside = all.filter((church) => church.region === region);
    if (!inside.length) return;
    const lngs = inside.map((church) => church.longitude), lats = inside.map((church) => church.latitude);
    instance.fitBounds([[Math.min(...lngs), Math.min(...lats)], [Math.max(...lngs), Math.max(...lats)]], { padding: 40, maxZoom: 13, duration: 600 });
  }, [region, all, mapReady]);

  const select = useCallback((church: Church, move: boolean) => {
    setSelected((current) => current === church.id && !move ? null : church.id);
    const instance = map.current;
    if (move && instance) instance.easeTo({ center: [church.longitude, church.latitude], zoom: Math.max(instance.getZoom(), 15), duration: 600 });
  }, []);
  // A dot picked on the map: its row is brought into view (it is listed once the map stops).
  useEffect(() => {
    if (!selected) return;
    const timer = setTimeout(() => list.current?.querySelector(`[data-church="${selected}"]`)?.scrollIntoView({ block: "nearest", behavior: "smooth" }), 80);
    return () => clearTimeout(timer);
  }, [selected, listed]);

  const ask = (church: Church | null, button: HTMLButtonElement) => {
    opener.current = button;
    if (!member) { setLogin(localizedPath(CHURCH_PATHS[country], locale, { tab: "churches" })); return; }
    setRequest({ church });
  };
  const changeCountry = (next: string) => {
    const code = CHURCH_COUNTRIES.find((item) => item === next);
    if (code && code !== country) router.push(localizedPath(CHURCH_PATHS[code], locale, { tab: tab === "churches" ? "churches" : undefined }));
  };

  const count = Array.isArray(churches) ? listed.length : 0;
  return <div className="country-page country-page--split church-page" data-tab={tab}>
    <section className="split-panel" aria-label={churchBrand(locale)}>
      <div className="split-panel__top">
        <header className="home-masthead">
          <Link className="home-back" href={localizedPath(CHURCH_HOME, locale)} aria-label={t("{brand} 처음으로", { brand: churchBrand(locale) })} title={t("뒤로가기")}>{BACK_ICON}</Link>
          <BrandSwitch current="church" />
        </header>
        <div className="church-intro">
          <h1><Flag iso={country} size={22} />{t("{country}의 교회", { country: t(countries[country].name) })}</h1>
          <SelectChip display={t(countries[country].name)} aria-label={t("나라")} value={country} onChange={(event) => changeCountry(event.target.value)}>
            {CHURCH_COUNTRIES.map((code) => <option key={code} value={code}>{t(countries[code].name)}</option>)}
          </SelectChip>
        </div>
        <div className="church-tabs" role="tablist" aria-label={t("보기")}>
          <button type="button" role="tab" id="church-tab-history" aria-selected={tab === "history"} aria-controls="church-tabpanel" onClick={() => pickTab("history")}>{t("역사·이슈")}</button>
          <button type="button" role="tab" id="church-tab-churches" aria-selected={tab === "churches"} aria-controls="church-tabpanel" onClick={() => pickTab("churches")}>{t("교회 찾기")}</button>
        </div>
        {tab === "churches" && <div className="church-filters">
          <label className="church-search">
            <svg width="18" height="18" viewBox="0 0 24 24" fill="none" aria-hidden="true"><circle cx="11" cy="11" r="6.5" stroke="currentColor" strokeWidth="1.8" /><path d="m16 16 4 4" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" /></svg>
            <input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder={t("교회 이름이나 주소로 찾기")} aria-label={t("교회 이름이나 주소로 찾기")} enterKeyHint="search" />
          </label>
          <div className="church-chips">
            <SelectChip display={denomination ? t(DENOMINATION_LABELS[denomination]) : t("교단 전체")} active={!!denomination} aria-label={t("교단")} value={denomination} onChange={(event) => { setDenomination(event.target.value as Denomination | ""); event.target.blur(); }}>
              <option value="">{t("교단 전체")}</option>
              {DENOMINATIONS.filter((value) => denominationCounts[value]).map((value) => <option key={value} value={value}>{t(DENOMINATION_LABELS[value])} ({denominationCounts[value]})</option>)}
            </SelectChip>
            {regions.length > 1 && <SelectChip display={region || t("지역 전체")} active={!!region} aria-label={t("지역")} value={region} onChange={(event) => { setRegion(event.target.value); event.target.blur(); }}>
              <option value="">{t("지역 전체")}</option>
              {regions.map(([name, n]) => <option key={name} value={name}>{name} ({n})</option>)}
            </SelectChip>}
          </div>
        </div>}
      </div>

      {tab === "churches" && <div className="split-panel__summary">
        <span aria-live="polite">{churches === null ? t("불러오는 중…") : churches === "failed" ? t("교회를 불러오지 못했어요.") : query ? t("찾은 교회 {count}곳", { count: count.toLocaleString(locale) }) : t("지도에 보이는 교회 {count}곳", { count: count.toLocaleString(locale) })}</span>
        <button type="button" className="list-view__chip" onClick={(event) => ask(null, event.currentTarget)}>{t("+ 우리 교회 등록하기")}</button>
      </div>}

      <div ref={list} className="split-panel__list" id="church-tabpanel" role="tabpanel" aria-labelledby={tab === "history" ? "church-tab-history" : "church-tab-churches"} tabIndex={-1}>
        {tab === "history" ? (history ? <ChurchHistoryView history={history} worldLink={localizedPath("/church/history", locale)} />
          : <div className="split-panel__notice"><p>{t("이 나라의 교회 역사를 정리하고 있어요. 곧 공개할게요.")}</p><button type="button" className="list-view__chip" onClick={() => pickTab("churches")}>{t("교회 찾기")}</button></div>)
          : churches === "failed" ? <div className="split-panel__notice" role="alert"><p>{t("교회를 불러오지 못했어요.")}</p><button type="button" className="list-view__chip" onClick={() => window.location.reload()}>{t("다시 시도")}</button></div>
          : churches === null ? <p className="split-panel__notice" role="status">{t("불러오는 중…")}</p>
          : !listed.length ? <div className="split-panel__notice"><p>{query || denomination || region ? t("조건에 맞는 교회가 없어요.") : t("지도에 보이는 곳에 등록된 교회가 없어요. 지도를 옮기거나 줄여보세요.")}</p></div>
          : <>
            <ul className="church-list">
              {rows.map((church) => {
                const open = church.id === selected;
                return <li key={church.id} data-church={church.id} className={`church-row${open ? " is-open" : ""}`}>
                  <button type="button" className="church-row__head" aria-expanded={open} onClick={() => select(church, !open)}>
                    <strong>{church.name}</strong>
                    <span className="church-row__meta">
                      {[church.denomination ? t(DENOMINATION_LABELS[church.denomination]) : "", church.region || "", view ? formatDistance(kmBetween(view.center, church) * 1000) : ""].filter(Boolean).join(" · ")}
                    </span>
                    {church.address && <span className="church-row__address">{church.address}</span>}
                  </button>
                  {open && <div className="church-row__more">
                    {church.serviceTimes && <p><b>{t("예배 시간")}</b> {church.serviceTimes}</p>}
                    <div className="church-row__links">
                      {directionsLinks({ latitude: church.latitude, longitude: church.longitude, title: church.name, address: church.address || undefined, countryCode: country }, locale).map((link) =>
                        <a key={link.service} className="list-view__chip" href={link.href} target="_blank" rel="noopener noreferrer">{t(link.label)}</a>)}
                      {church.website && <a className="list-view__chip" href={church.website} target="_blank" rel="noopener noreferrer nofollow">{t("웹사이트")}</a>}
                      {church.phone && <a className="list-view__chip" href={`tel:${church.phone.replace(/[^\d+]/g, "")}`}>{church.phone}</a>}
                    </div>
                    <button type="button" className="church-row__fix" onClick={(event) => ask(church, event.currentTarget)}>{t("정보 수정 요청")}</button>
                  </div>}
                </li>;
              })}
            </ul>
            {listed.length > limit && <div className="church-more"><button type="button" className="list-view__chip" onClick={() => setLimit((value) => value + PAGE)}>{t("더 보기 ({count}곳 남음)", { count: (listed.length - limit).toLocaleString(locale) })}</button></div>}
            <p className="church-credit">{t("교회 정보: © OpenStreetMap 기여자와 교회가 보내준 정보. 빠진 교회는 등록해 주세요.")}</p>
          </>}
      </div>
    </section>

    <div className="split-map">
      <div ref={container} className="church-map" aria-label={t("교회 지도")} role="region" />
      {mapFailed && <p className="split-panel__notice church-map__failed" role="alert">{t("지도를 불러오지 못했어요.")}</p>}
    </div>

    {request && <ChurchRequestDialog country={country} church={request.church} opener={opener} onClose={() => setRequest(null)} />}
    {login && <AccountDialog opener={opener} next={login} intro={t("Google로 로그인하면 교회를 등록하거나 정보 수정을 요청할 수 있어요. 처음이면 자동으로 가입됩니다.")} onClose={() => setLogin(null)} />}
  </div>;
}
