// Pure recommendation rules. No personal location, AI calls, or fabricated prices/routes.
import { isCountryCode, type CountryCode } from "./countries";
import { EVENT_THEMES } from "./event-themes";
import { validDate, upcomingWeekend, overlapsDates, safeEventLink } from "./play-festivals";
import { individualDates, eventPath, eventDate } from "./events";
import { directionsLinks } from "./event-actions";
import type { Locale } from "./i18n";

export const TRIP_INTERESTS = ["outdoors","food","culture","art","music","night","anything"] as const;
export const TRIP_COMPANIONS = ["family","couple","friends","solo"] as const;
export const TRIP_BUDGETS = ["free","prefer-free","any"] as const;
export const TRIP_TRANSPORTS = ["transit","car","any"] as const;
export const TRIP_PERIODS = ["weekend","week","month","custom"] as const;
export const TRIP_ZONES = {
  metro: ["서울특별시","경기도","인천광역시","서울","경기","인천"],
  gangwon: ["강원특별자치도","강원도","강원"],
  chungcheong: ["충청남도","충청북도","대전광역시","세종특별자치시","충남","충북","대전","세종"],
  yeongnam: ["부산광역시","대구광역시","울산광역시","경상북도","경상남도","부산","대구","울산","경북","경남"],
  honam: ["전남광주통합특별시","광주광역시","전라남도","전북특별자치도","전라북도","광주","전남","전북"],
  jeju: ["제주특별자치도","제주도","제주"],
} as const;
type Choice<T extends readonly string[]> = T[number];
export type TripInterest = Choice<typeof TRIP_INTERESTS>;
export type TripCompanion = Choice<typeof TRIP_COMPANIONS>;
export type TripBudget = Choice<typeof TRIP_BUDGETS>;
export type TripTransport = Choice<typeof TRIP_TRANSPORTS>;
export type TripPeriod = Choice<typeof TRIP_PERIODS>;
export type TripZone = keyof typeof TRIP_ZONES | "";
// Map handoff carries only a supported public country and broad Korean zone.
// No coordinates, search text, user location or specific district appears in the link.
const REGION_SLUGS:Record<Exclude<TripZone,"">,readonly string[]>={metro:["seoul","gyeonggi","incheon"],gangwon:["gangwon"],chungcheong:["chungnam","chungbuk","daejeon","sejong"],yeongnam:["busan","daegu","ulsan","gyeongbuk","gyeongnam"],honam:["gwangju","jeonnam","jeonbuk"],jeju:["jeju"]};
export function tripZoneForRegion(code:string,name?:string):TripZone {
  const values=[code,name??""];
  for(const zone of Object.keys(TRIP_ZONES) as Exclude<TripZone,"">[]){
    if(values.some(v=>(TRIP_ZONES[zone] as readonly string[]).includes(v)||REGION_SLUGS[zone].includes(v.toLowerCase())))return zone;
  }
  return "";
}
export function tripMapContext(country:unknown,zone:unknown):{country:CountryCode;zone:TripZone}{
  const valid=isCountryCode(country)?country:"kr";
  return {country:valid,zone:valid==="kr"&&isCountryCode(country)&&typeof zone==="string"&&Object.hasOwn(TRIP_ZONES,zone)?zone as TripZone:""};
}
export type TripInput = { country: CountryCode; zone: TripZone; period: TripPeriod; from: string; to: string; interests: TripInterest[]; companion: TripCompanion; budget: TripBudget; transport: TripTransport; locale: Locale };
const includes = <T extends readonly string[]>(values:T, x:unknown): x is T[number] => typeof x === "string" && values.includes(x);
const isoDay = (d: string, n: number) => new Date(Date.parse(d+"T00:00:00Z") + n * 86400000).toISOString().slice(0,10);
export function tripRange(input:Pick<TripInput,"period"|"from"|"to">, today:string) {
  if (!validDate(today)) return null;
  if (input.period==="weekend") return upcomingWeekend(today);
  if (input.period==="week") return {from:today,to:isoDay(today,6)};
  if (input.period==="month") return {from:today,to:isoDay(today,29)};
  if (input.period!=="custom" || !validDate(input.from) || !validDate(input.to) || input.from<today || input.to<input.from || input.to>isoDay(input.from,30) || input.from>isoDay(today,365) || input.to>isoDay(today,365)) return null;
  return {from:input.from,to:input.to};
}
export function parseTripInput(value:unknown):TripInput|null {
  if (!value || typeof value!=="object" || Array.isArray(value)) return null;
  const v=value as Record<string,unknown>;
  if (!isCountryCode(v.country) || typeof v.zone!=="string" || (v.zone!=="" && (v.country!=="kr" || !Object.hasOwn(TRIP_ZONES,v.zone)))
    || !includes(TRIP_PERIODS,v.period) || !includes(TRIP_COMPANIONS,v.companion) || !includes(TRIP_BUDGETS,v.budget) || !includes(TRIP_TRANSPORTS,v.transport)
    || !includes(["ko","en","zh-TW"] as const,v.locale) || !Array.isArray(v.interests) || v.interests.length<1 || v.interests.length>2
    || !v.interests.every(i=>includes(TRIP_INTERESTS,i)) || (v.interests.includes("anything") && v.interests.length!==1) || new Set(v.interests).size!==v.interests.length
    || typeof v.from!=="string" || typeof v.to!=="string" || v.from.length>10 || v.to.length>10) return null;
  return {country:v.country,zone:v.zone as TripZone,period:v.period,from:v.from,to:v.to,interests:v.interests,companion:v.companion,budget:v.budget,transport:v.transport,locale:v.locale};
}
export type TripCandidate = {id:string; title:string; country:CountryCode; region:string; regionCode:string; venue:string; address:string; latitude:number; longitude:number; startDate:string; endDate:string|null; approximate:boolean; status:string; category:string; tags:string[]; price:string|null; official:string|null; source:string|null};
const words = {
  outdoors:["자연","산천어","송어","얼음","눈썰매","꽃축제","벚꽃","숲","생태","등산","트레킹","해변","정원","nature","outdoor","garden","hiking","randonnée","jardin","自然","花季","健行","戶外"],
  food:["먹거리","맛집","음식","시장","먹방","맥주","와인","딸기","빵","커피","수산","food","market","gourmet","gastronomie","marché","美食","市集","夜市"],
  culture:["역사","박물관","유적","전통","문화재","국악","민속","궁궐","history","heritage","traditional","museum","patrimoine","musée","歷史","傳統","古蹟","博物館"],
  art:["전시","미술","공예","사진전","갤러리","디자인","exhibition","art exhibition","gallery","exposition","galerie","藝術","展覽","美術"],
  music:["공연","콘서트","뮤지컬","연극","오페라","재즈","음악","concert","music","theatre","theater","spectacle","musique","音樂","演奏","演出","劇場"],
  night:["야경","야간","빛축제","불빛","불꽃","별빛","달빛","등불","일루미네이션","lantern","lights","fireworks","night","nocturne","illuminations","燈會","煙火","夜間","燈節","光節","夜市"],
} as const;
const interestsTags:Record<Exclude<TripInterest,"anything">,string[]>={outdoors:["nature","walk","sport"],food:["food","flea-market"],culture:["history","gugak","literature","chinese-opera"],art:["contemporary-art","photo","painting","street-art","comics"],music:["concert","theater","musical","dance","gugak","chinese-opera"],night:["night"]};
function textMatch(text:string, candidates:readonly string[]) { return candidates.some(w=>text.includes(w.toLocaleLowerCase())); }
export function interestMatches(event:TripCandidate, preferences:TripInterest[]):TripInterest[] {
  const title=event.title.toLocaleLowerCase();
  return preferences.filter(i=>i==="anything" || interestsTags[i].some(t=>event.tags.includes(t)) || textMatch(title,words[i]) || (i==="art" && event.category==="exhibition") || (i==="music" && event.category==="performance"));
}
export function companionMatch(event:TripCandidate, companion:TripCompanion) {
  if (companion!=="family" && companion!=="couple") return false;
  const theme=EVENT_THEMES[companion==="family"?"kids":"date"];
  return theme.tags.some(t=>event.tags.includes(t)) || textMatch(event.title.toLocaleLowerCase(),theme.words);
}
// Only unqualified source values. "Free for children", mixed paid/free or missing price are NOT free.
export function isExplicitFree(price:string|null) {
  if (!price) return false;
  return ["무료","입장 무료","입장무료","무료입장","free","free admission","free activities","gratuit","gratuite","免費","免門票","無料","入場無料"].includes(price.trim().toLocaleLowerCase());
}
// A date range is not an opening calendar. Only one-day listings and explicitly
// enumerated sessions give specific listed dates; never choose a day from a range.
export type TripDateMatch = {kind:"listed";dates:string[]} | {kind:"overlap";from:string;to:string};
export function tripDateMatch(event:TripCandidate, from:string,to:string):TripDateMatch|null {
  if (event.status!=="scheduled" || event.approximate || !validDate(event.startDate)) return null;
  const discrete=individualDates({id:event.id,startDate:event.startDate,endDate:event.endDate,dateApproximate:event.approximate});
  if (!overlapsDates(from,to,event.startDate,event.endDate,discrete)) return null;
  if (discrete) return {kind:"listed",dates:discrete.filter(d=>d>=from&&d<=to)};
  const end=event.endDate??event.startDate;
  if (end===event.startDate) return {kind:"listed",dates:[event.startDate]};
  return {kind:"overlap",from:event.startDate>from?event.startDate:from,to:end<to?end:to};
}
const firstMatchingDate=(date:TripDateMatch)=>date.kind==="listed"?date.dates[0]:date.from;
export type TripRecommendation = Omit<TripCandidate,"official"|"source"> & { dateMatch:TripDateMatch; dateLabel:string; matches:TripInterest[]; companionHint:boolean; free:boolean; href:string; sourceHref:string; hasOfficial:boolean; directionOptions:{label:string;href:string}[] };
export function tripDirections(event:TripCandidate, transport:TripTransport, locale:Locale) {
  if (!Number.isFinite(event.latitude)||!Number.isFinite(event.longitude)||Math.abs(event.latitude)>90||Math.abs(event.longitude)>180||(event.latitude===0&&event.longitude===0)) return [];
  const links=directionsLinks({title:event.title,venue:event.venue,address:event.address,latitude:event.latitude,longitude:event.longitude,countryCode:event.country},locale);
  return links.filter(l=>transport!=="car" || l.service!=="naver").filter(l=>transport!=="transit"||l.service!=="kakao").map(l=>{
    const url=new URL(l.href);
    if (l.service==="google" && transport!=="any") url.searchParams.set("travelmode",transport==="car"?"driving":"transit");
    return {label:l.service,href:url.href};
  });
}
export function rankTrips(events:readonly TripCandidate[],input:TripInput,range:{from:string;to:string},limit=3):TripRecommendation[] {
  const scored=events.flatMap(event=>{
    if (event.country!==input.country || (input.zone && !(TRIP_ZONES[input.zone] as readonly string[]).includes(event.regionCode))) return [];
    const dateMatch=tripDateMatch(event,range.from,range.to);
    const official=safeEventLink(event.official), sourceHref=official??safeEventLink(event.source);
    if (!dateMatch||!sourceHref) return [];
    const free=isExplicitFree(event.price);
    if (input.budget==="free"&&!free) return [];
    const matches=interestMatches(event,input.interests), companionHint=companionMatch(event,input.companion);
    const score=matches.length*10 + (companionHint?4:0) + (input.budget==="prefer-free"&&free?6:0) + (official?1:0);
    const {official:_official,source:_source,...publicFields}=event;
    const recommendation:TripRecommendation={...publicFields,dateMatch,dateLabel:eventDate({id:event.id,startDate:event.startDate,endDate:event.endDate,dateApproximate:event.approximate}),matches,companionHint,free,href:eventPath({id:event.id,countryCode:event.country},input.locale),sourceHref,hasOfficial:!!official,directionOptions:tripDirections(event,input.transport,input.locale)};
    return [{recommendation,score}];
  }).sort((a,b)=> b.score-a.score || firstMatchingDate(a.recommendation.dateMatch).localeCompare(firstMatchingDate(b.recommendation.dateMatch)) || a.recommendation.id.localeCompare(b.recommendation.id));
  // Relevance stays strictly first. Among equal scores, represent an as-yet
  // uncovered selected interest, then another region and event category.
  const results:TripRecommendation[]=[]; const seen=new Set<string>();
  while(scored.length&&results.length<limit){
    const top=scored[0].score;
    const covered=new Set(results.flatMap(r=>r.matches));
    const regions=new Set(results.map(r=>r.regionCode));
    const categories=new Set(results.map(r=>r.category));
    const novelty=(r:TripRecommendation)=>r.matches.filter(match=>!covered.has(match)).length*4+(!regions.has(r.regionCode)?2:0)+(!categories.has(r.category)?1:0);
    let index=0,best=-1;
    for(let i=0;i<scored.length&&scored[i].score===top;i++){
      const value=novelty(scored[i].recommendation);
      if(value>best){best=value;index=i;}
    }
    const {recommendation:r}=scored.splice(index,1)[0];
    const key=r.title.trim().toLocaleLowerCase()+"|"+r.venue.trim().toLocaleLowerCase();
    if(seen.has(key))continue;
    seen.add(key);results.push(r);
  }
  return results;
}
