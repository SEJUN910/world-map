"use client";
import { useState, useTransition, useRef, useEffect } from "react";
import { countries, COUNTRY_CODES, type CountryCode } from "@/lib/countries";
import { translate, type Locale } from "@/lib/i18n";
import { TRIP_ZONES, TRIP_PERIODS, tripRange, type TripInput } from "@/lib/trip-finder";
import { todayInCountry } from "@/lib/events";
import { localizedPath, regionPath } from "@/lib/seo";
import { sendFilter } from "@/lib/analytics-client";
import { recommendTrips, type TripResult, type TripCardResult } from "./actions";
import { c, option } from "./copy";
import { createTripQuizDeck, tripScenario, type TripQuizDeck } from "@/lib/trip-quiz-bank";
import { tripMood, tripMoodId, tripMoodTitle, type TripMoodId, tripShareCopy } from "@/lib/trip-share";
import { TripShareControls } from "./share-controls";
import { travelGuides, TRAVEL_GUIDE_PATHS } from "@/lib/travel-guides";
import { TRIP_QUIZ_CHOICES, applyTripQuizAnswer, type QuizAnswers, type QuizChoice } from "@/lib/trip-quiz";
import "./trip-finder.css";

type Props={locale:Locale;today:string;initialDeck:TripQuizDeck;initialContext:Pick<TripInput,"country"|"zone">;friendMood?:TripMoodId};
const categoryKey=(category:string)=>category==="festival"?"categoryFestival":category==="exhibition"?"categoryExhibition":category==="performance"?"categoryPerformance":"categoryOther";
function TripPoster({item,locale}:{item:TripCardResult;locale:Locale}){
  const [failed,setFailed]=useState(false);
  return <figure className="trip-poster" data-category={item.category}>
    {item.poster&&!failed?<><img src={item.poster} alt="" width={240} height={320} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>{item.credit&&<figcaption>{c.credit[locale]}: {item.credit}</figcaption>}</>:<div className="trip-poster__fallback"><span>{c.noPhoto[locale]}</span></div>}
  </figure>;
}
function TripHeader({locale}:{locale:Locale}){
  return <header className="trip-header"><h1>{c.title[locale]}</h1></header>;
}
export function TripFinder({locale,today,initialDeck,initialContext,friendMood}:Props){
  const t=<K extends keyof typeof c>(key:K)=>c[key][locale];
  const [input,setInput]=useState<TripInput>({...initialContext,period:"weekend",from:today,to:today,interests:["anything"],companion:"friends",budget:"prefer-free",transport:"any",locale});
  const [step,setStep]=useState(0), [result,setResult]=useState<TripResult|null>(null), [pending,startTransition]=useTransition();
  const [answers,setAnswers]=useState<QuizAnswers>({});
  const [deck,setDeck]=useState(initialDeck);
  const [contextOpen,setContextOpen]=useState(false);
  const [leavingChoice,setLeavingChoice]=useState<QuizChoice|null>(null);
  const locked=useRef(false);
  const advanceTimer=useRef<number|null>(null);
  useEffect(()=>()=>{if(advanceTimer.current!==null)window.clearTimeout(advanceTimer.current);},[]);
  const busy=pending||leavingChoice!==null;
  const heading=useRef<HTMLHeadingElement>(null);
  const mounted=useRef(false);
  useEffect(()=>{if(mounted.current){heading.current?.focus({preventScroll:true});window.scrollTo({top:0,behavior:"instant"});}else mounted.current=true;},[step,result]);
  function update<K extends keyof TripInput>(key:K,value:TripInput[K]){setInput(old=>({...old,[key]:value}));}
  const selectedRange=tripRange(input,todayInCountry(input.country));
  const dateRangeValid=!!selectedRange;
  function submit(nextInput:TripInput){
    if(!tripRange(nextInput,todayInCountry(nextInput.country))){
      setContextOpen(true);setResult({status:"invalid"});return;
    }
    startTransition(async()=>{
      try{
        const response=await recommendTrips({...nextInput,locale});
        setResult(response);
        if(response.status==="ok"&&response.items.length)sendFilter(locale,"play","trip-finder-complete");
      }catch{setResult({status:"error"});}
    });
  }
  function commitAnswer(value:QuizChoice){
    if(pending)return;
    const next=applyTripQuizAnswer(input,answers,step,value);
    if(!next)return;
    setInput(next.input);setAnswers(next.answers);setResult(null);
    if(step===0)sendFilter(locale,"play","trip-finder-start");
    if(step<TRIP_QUIZ_CHOICES.length-1){
      setContextOpen(false);setStep(step+1);
    }else submit(next.input);
  }
  function answer(value:QuizChoice){
    if(busy||locked.current)return;
    if(step===TRIP_QUIZ_CHOICES.length-1||window.matchMedia("(prefers-reduced-motion: reduce)").matches){commitAnswer(value);return;}
    locked.current=true;
    setLeavingChoice(value);
    advanceTimer.current=window.setTimeout(()=>{
      advanceTimer.current=null;
      commitAnswer(value);
      setLeavingChoice(null);
      locked.current=false;
    },140);
  }
  function contextControls(){
    return <aside className="trip-context" aria-label={t("context")}>
      <div className="trip-context-line"><span><strong>{translate(locale,countries[input.country].name)}{input.zone?" · "+option[input.zone][locale]:""}</strong> <span>· {option[input.period][locale]}</span></span><button type="button" className="trip-context-toggle" aria-label={`${t("context")} ${contextOpen?t("contextDone"):t("contextToggle")}`} aria-expanded={contextOpen} aria-controls="trip-context-fields" disabled={busy} onClick={()=>setContextOpen(open=>!open)}>{contextOpen?t("contextDone"):t("contextToggle")}</button></div>
      <div id="trip-context-fields" hidden={!contextOpen}>
        <fieldset className="trip-fieldset" disabled={busy}>
          <legend className="trip-label">{t("context")}</legend>
          <div className="trip-location-grid"><label className="trip-label">{t("country")}<select value={input.country} onChange={e=>setInput(old=>({...old,country:e.target.value as CountryCode,zone:""}))}>{COUNTRY_CODES.map(code=><option key={code} value={code}>{translate(locale,countries[code].name)}</option>)}</select></label>
          {input.country==="kr"&&<label className="trip-label">{t("zone")}<select value={input.zone} onChange={e=>update("zone",e.target.value as TripInput["zone"])}><option value="">{option.all[locale]}</option>{Object.keys(TRIP_ZONES).map(z=><option key={z} value={z}>{option[z as keyof typeof TRIP_ZONES][locale]}</option>)}</select></label>}</div>
          <fieldset className="trip-fieldset"><legend className="trip-label">{t("period")}</legend><div className="trip-options">{TRIP_PERIODS.map(value=><label key={value} className="trip-option" data-selected={input.period===value}><input type="radio" name="period" value={value} checked={input.period===value} onChange={()=>update("period",value)}/><span>{option[value][locale]}</span></label>)}</div></fieldset>
          {input.period==="custom"&&<div className="trip-date-grid"><label className="trip-label">{t("from")}<input type="date" required value={input.from} onChange={e=>setInput(old=>({...old,from:e.target.value,to:old.to<e.target.value?e.target.value:old.to}))}/></label><label className="trip-label">{t("to")}<input type="date" required min={input.from} value={input.to} onChange={e=>update("to",e.target.value)}/></label><p className="trip-small">{t("dateHelp")}</p></div>}
          {selectedRange&&<p className="trip-period-preview" role="status">{t("searchRange")}: <time dateTime={selectedRange.from}>{selectedRange.from}</time>{selectedRange.from!==selectedRange.to&&<> – <time dateTime={selectedRange.to}>{selectedRange.to}</time></>}</p>}
          {!dateRangeValid&&<p role="alert">{t("invalid")}</p>}
        </fieldset>
      </div>
    </aside>;
  }
  function recommendation(r:TripCardResult,index:number){
    const exact=r.matches.length>0;
    return <article className="trip-card" data-featured={index===0} key={r.id}>
      <div className="trip-card-overview">
        <TripPoster key={r.id+"|"+r.poster} item={r} locale={locale}/>
        <div className="trip-card-identity">
          <div className="trip-card-top"><span>{index+1}. {t(categoryKey(r.category))}</span></div>
          <h3>{r.title}</h3><p className="trip-place">{r.region}{r.venue&&r.venue!==r.region?" · "+r.venue:""}</p>
          {exact&&<p className="trip-match" data-match={exact}>{input.interests[0]==="anything"?t("conditions"):`${t("exact")}: ${r.matches.map(i=>option[i][locale]).join(" · ")}`}</p>}
        </div>
      </div>
      {!exact&&<p className="trip-match-note">{t("fallback")}</p>}
      {r.companionHint&&<p className="trip-match-note">{input.companion==="family"?t("familyHint"):t("coupleHint")}</p>}
      <dl className="trip-facts trip-facts--summary"><div><dt>{t(r.dateMatch.kind==="listed"?"listedDates":"overlapDates")}</dt><dd>{r.dateMatch.kind==="listed"?r.dateMatch.dates.map((date,i)=><span key={date}>{i>0?" · ":""}<time dateTime={date}>{date}</time></span>):<><time dateTime={r.dateMatch.from}>{r.dateMatch.from}</time>{r.dateMatch.to!==r.dateMatch.from&&<> – <time dateTime={r.dateMatch.to}>{r.dateMatch.to}</time></>}</>}</dd></div><div><dt>{t("sourceTitle")}</dt><dd>{r.price||t("unknown")}</dd></div></dl>
      <p className="trip-notice">{t(r.dateMatch.kind==="overlap"?"overlapNotice":"listedNotice")}</p>
      <div className="trip-links trip-primary-links"><a className="play-button" href={r.href}>{t("map")}</a><a className="play-link" href={r.sourceHref} target="_blank" rel="noopener noreferrer">{r.hasOfficial?t("official"):t("source")}</a></div>
      <section className="trip-route" aria-label={t("directions")}><h4>{t("directions")} <span>{option[input.transport==="any"?"anyTransport":input.transport][locale]}</span></h4>
        <div className="trip-links">{r.directionOptions.length?r.directionOptions.map(d=><a data-play-action="directions" className="play-link" key={d.label} href={d.href} target="_blank" rel="noopener noreferrer">{d.label==="google"?"Google Maps":d.label==="naver"?({ko:"네이버 지도",en:"Naver Map","zh-TW":"Naver 地圖"}[locale]):({ko:"카카오맵",en:"Kakao Map","zh-TW":"Kakao 地圖"}[locale])} ↗</a>):<p>{t("routeMissing")}</p>}</div>
      </section>
      {index===0&&<a className="trip-browse-link" href={localizedPath(r.country==="kr"&&r.regionCode?regionPath(r.regionCode):countries[r.country].path,locale)}>{tripShareCopy.browse[locale]} →</a>}
      <details className="trip-detail"><summary>{t("details")}</summary><dl className="trip-facts"><div><dt>{t("dates")}</dt><dd>{r.dateLabel}</dd></div>{r.address&&<div><dt>{t("address")}</dt><dd>{r.address}</dd></div>}</dl><p>{t(input.transport==="transit"?"transitPlan":input.transport==="car"?"carPlan":"anyPlan")}</p><p>{t("routeHelp")}</p></details>
    </article>;
  }
  const reset=()=>{setResult(null);setContextOpen(false);setStep(0);setAnswers({});setDeck(createTripQuizDeck(deck));setInput(old=>({...old,interests:["anything"],companion:"friends",budget:"prefer-free",transport:"any"}));};
  const editContext=()=>{setResult(null);setStep(TRIP_QUIZ_CHOICES.length-1);setContextOpen(true);};
  const summary=[translate(locale,countries[input.country].name),input.zone?option[input.zone][locale]:null,option[input.companion][locale],...input.interests.map(value=>option[value][locale]),option[input.budget][locale],option[input.transport==="any"?"anyTransport":input.transport][locale]].filter(Boolean);
  if(result?.status==="ok")return <><TripHeader locale={locale}/><section className="trip-results" aria-labelledby="trip-result-heading">
    <div className="trip-result-head"><div className="trip-result-heading"><p className="trip-result-dates"><time dateTime={result.range.from}>{result.range.from}</time> – <time dateTime={result.range.to}>{result.range.to}</time></p><p className="trip-mood-label">{t("styleLabel")}</p><h2 ref={heading} tabIndex={-1} id="trip-result-heading">{tripMood(input.interests,locale)}</h2></div><div className="trip-result-meta"><span>{t("resultCount").replace("{count}",String(result.items.length))}</span><button className="play-link" onClick={editContext}>{t("editShort")}</button></div><details className="trip-summary-details"><summary>{t("context")}</summary><p className="trip-summary">{summary.join(" · ")}</p></details>{friendMood&&<aside className="trip-friend"><p>{tripShareCopy.friend[locale]}: <strong>{tripMoodTitle(friendMood,locale)}</strong></p><p>{tripShareCopy[friendMood===tripMoodId(input.interests)?"same":"different"][locale]}</p></aside>}<TripShareControls key={tripMoodId(input.interests)+":"+(result.items[0]?.id??"")} id={tripMoodId(input.interests)} locale={locale} destination={result.items[0]?{id:result.items[0].id,title:result.items[0].title,region:result.items[0].region,venue:result.items[0].venue}:undefined}/></div>
    {result.items.length?<><h3 className="trip-result-section-title">{tripShareCopy.destination[locale]}</h3>{result.items.map(recommendation)}</>:<div className="play-panel"><p role="status">{t("empty")}</p></div>}
    {result.limited&&<p>{t("limited")}</p>}
    {!!result.items.length&&<section className="play-panel"><h3>{t("before")}</h3><ul className="trip-checks"><li>{t("check1")}</li><li>{t("check2")}</li></ul></section>}
    <div className="trip-links"><button className="play-button" onClick={reset}>{t("edit")}</button><a className="play-link" href={countries[input.country].path+"?lang="+locale}>{t("more")} →</a></div>
    <nav className="trip-guide-links">{TRAVEL_GUIDE_PATHS.map(path=><a key={path} href={localizedPath(path,locale)}>{travelGuides[path].short[locale]} →</a>)}</nav><p className="trip-small">{t("disclaimer")}</p>
  </section></>;
  const scenario=tripScenario(step,deck);
  return <div className="trip-conversation">
    <h1 className="trip-sr-only">{t("title")}</h1>
    {contextControls()}
    <section className="trip-survey" aria-labelledby="trip-step-heading">
      <div className="trip-stage" key={step} data-leaving={leavingChoice!==null}>
        <div className="trip-progress-dots" aria-hidden="true">{TRIP_QUIZ_CHOICES.map((_,i)=><span key={i} data-state={i<step?"done":i===step?"current":"upcoming"}/>)}</div>
        <h2 id="trip-step-heading" ref={heading} tabIndex={-1}><span className="trip-sr-only">{t("progress").replace("{current}",String(step+1)).replace("{total}",String(TRIP_QUIZ_CHOICES.length))}: </span>{scenario.prompt[locale]}</h2>
        <div className="trip-quiz-answers" role="group" aria-labelledby="trip-step-heading">
          {TRIP_QUIZ_CHOICES[step].map(value=><button className="trip-answer" type="button" key={value} data-value={value} aria-pressed={(leavingChoice??answers[step])===value} disabled={busy} onClick={()=>answer(value)}>{scenario.choices[value]?.[locale]??option[value][locale]}</button>)}
        </div>
      </div>
      {pending&&<p className="trip-status" role="status">{t("loading")}</p>}
      {result?.status==="error"&&<p className="trip-status" role="alert">{t("error")}</p>}
      {result?.status==="invalid"&&!contextOpen&&<p className="trip-status" role="alert">{t("invalid")}</p>}
      <div className="trip-navigation">{step>0&&<button className="trip-back" type="button" disabled={busy} onClick={()=>{setStep(step-1);setResult(null);setContextOpen(false);}}>‹ {t("back")}</button>}</div>
    </section>
  </div>;
}
