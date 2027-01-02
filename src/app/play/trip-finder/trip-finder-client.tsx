"use client";
import { useState, useTransition, useRef, useEffect } from "react";
import { countries, COUNTRY_CODES, type CountryCode } from "@/lib/countries";
import { translate, type Locale } from "@/lib/i18n";
import { TRIP_ZONES, tripRange, type TripInput, type TripPeriod } from "@/lib/trip-finder";
import { todayInCountry } from "@/lib/events";
import { localizedPath, regionPath } from "@/lib/seo";
import { sendFilter } from "@/lib/analytics-client";
import { recommendTrips, type TripResult, type TripCardResult } from "./actions";
import { c, option } from "./copy";
import { createTripQuizDeck, tripScenario, type TripQuizDeck } from "@/lib/trip-quiz-bank";
import { tripMood, tripMoodId, tripMoodTitle, type TripMoodId, tripShareCopy } from "@/lib/trip-share";
import { TripShareControls } from "./share-controls";
import { travelGuides, TRAVEL_GUIDE_PATHS } from "@/lib/travel-guides";
import { TRIP_QUIZ_CHOICES, applyTripQuizAnswer, completeTripQuiz, type TripPreferences, type ChosenTripDates, type QuizAnswers, type QuizChoice } from "@/lib/trip-quiz";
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
  const [input,setInput]=useState<TripPreferences>({...initialContext,interests:["anything"],companion:"friends",budget:"prefer-free",transport:"any",locale});
  const [step,setStep]=useState(0), [result,setResult]=useState<TripResult|null>(null), [pending,startTransition]=useTransition();
  const [answers,setAnswers]=useState<QuizAnswers>({});
  const [deck,setDeck]=useState(initialDeck);
  const [contextOpen,setContextOpen]=useState(false);
  const [customOpen,setCustomOpen]=useState(false);
  const [customFrom,setCustomFrom]=useState(today),[customTo,setCustomTo]=useState(today);
  const [selectedPeriod,setSelectedPeriod]=useState<TripPeriod|null>(null);
  const [chosenDates,setChosenDates]=useState<ChosenTripDates|null>(null);
  const submitting=useRef(false);
  const [leavingChoice,setLeavingChoice]=useState<QuizChoice|null>(null);
  const locked=useRef(false);
  const advanceTimer=useRef<number|null>(null);
  useEffect(()=>()=>{if(advanceTimer.current!==null)window.clearTimeout(advanceTimer.current);},[]);
  const busy=pending||leavingChoice!==null;
  const heading=useRef<HTMLHeadingElement>(null);
  const mounted=useRef(false);
  useEffect(()=>{if(mounted.current){heading.current?.focus({preventScroll:true});window.scrollTo({top:0,behavior:"instant"});}else mounted.current=true;},[step,result]);
  const dateStep=step===TRIP_QUIZ_CHOICES.length;
  const localToday=todayInCountry(input.country);
  function update<K extends keyof TripPreferences>(key:K,value:TripPreferences[K]){setInput(old=>({...old,[key]:value}));}
  function submitDates(dates:ChosenTripDates,period:TripPeriod){
    if(!dateStep||pending||submitting.current)return;
    const nextInput=completeTripQuiz(input,answers,dates,todayInCountry(input.country));
    if(!nextInput){setResult({status:"invalid"});return;}
    setResult(null);setChosenDates(dates);setSelectedPeriod(period);
    submitting.current=true;
    startTransition(async()=>{
      try{
        const response=await recommendTrips(nextInput);
        setResult(response);
        if(response.status==="ok"&&response.items.length)sendFilter(locale,"play","trip-finder-complete");
      }catch{setResult({status:"error"});}
      finally{submitting.current=false;}
    });
  }
  function choosePreset(period:Exclude<TripPeriod,"custom">,range:ChosenTripDates){
    if(!submitting.current&&!pending){setCustomOpen(false);submitDates(range,period);}
  }
  function commitAnswer(value:QuizChoice){
    if(pending||dateStep)return;
    const next=applyTripQuizAnswer(input,answers,step,value);
    if(!next)return;
    setInput(next.input);setAnswers(next.answers);setResult(null);
    if(step===0)sendFilter(locale,"play","trip-finder-start");
    // The fifth answer leads to date selection, never to the recommendation action.
    setContextOpen(false);setStep(step+1);
  }
  function answer(value:QuizChoice){
    if(busy||locked.current||dateStep)return;
    if(window.matchMedia("(prefers-reduced-motion: reduce)").matches){commitAnswer(value);return;}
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
      <div className="trip-context-line"><span><strong>{translate(locale,countries[input.country].name)}{input.zone?" · "+option[input.zone][locale]:""}</strong></span><button type="button" className="trip-context-toggle" aria-label={`${t("context")} ${contextOpen?t("contextDone"):t("contextToggle")}`} aria-expanded={contextOpen} aria-controls="trip-context-fields" disabled={busy} onClick={()=>setContextOpen(open=>!open)}>{contextOpen?t("contextDone"):t("contextToggle")}</button></div>
      <div id="trip-context-fields" hidden={!contextOpen}>
        <fieldset className="trip-fieldset" disabled={busy}>
          <legend className="trip-label">{t("context")}</legend>
          <div className="trip-location-grid"><label className="trip-label">{t("country")}<select value={input.country} onChange={e=>{const country=e.target.value as CountryCode;setInput(old=>({...old,country,zone:""}));setSelectedPeriod(null);setChosenDates(null);setCustomOpen(false);setResult(null);}}>{COUNTRY_CODES.map(code=><option key={code} value={code}>{translate(locale,countries[code].name)}</option>)}</select></label>
          {input.country==="kr"&&<label className="trip-label">{t("zone")}<select value={input.zone} onChange={e=>update("zone",e.target.value as TripInput["zone"])}><option value="">{option.all[locale]}</option>{Object.keys(TRIP_ZONES).map(z=><option key={z} value={z}>{option[z as keyof typeof TRIP_ZONES][locale]}</option>)}</select></label>}</div>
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
      <dl className="trip-facts trip-facts--summary"><div><dt>{t("eventSchedule")}</dt><dd>{r.dateLabel}</dd></div><div><dt>{t("sourceTitle")}</dt><dd>{r.price||t("unknown")}</dd></div></dl>
      <p className="trip-notice">{t("visitNotice")}</p>
      <div className="trip-links trip-primary-links"><a className="play-button" href={r.href}>{t("map")}</a><a className="play-link" href={r.sourceHref} target="_blank" rel="noopener noreferrer">{r.hasOfficial?t("official"):t("source")}</a></div>
      <section className="trip-route" aria-label={t("directions")}><h4>{t("directions")} <span>{option[input.transport==="any"?"anyTransport":input.transport][locale]}</span></h4>
        <div className="trip-links">{r.directionOptions.length?r.directionOptions.map(d=><a data-play-action="directions" className="play-link" key={d.label} href={d.href} target="_blank" rel="noopener noreferrer">{d.label==="google"?"Google Maps":d.label==="naver"?({ko:"네이버 지도",en:"Naver Map","zh-TW":"Naver 地圖"}[locale]):({ko:"카카오맵",en:"Kakao Map","zh-TW":"Kakao 地圖"}[locale])} ↗</a>):<p>{t("routeMissing")}</p>}</div>
      </section>
      {index===0&&<a className="trip-browse-link" href={localizedPath(r.country==="kr"&&r.regionCode?regionPath(r.regionCode):countries[r.country].path,locale)}>{tripShareCopy.browse[locale]} →</a>}
      <details className="trip-detail"><summary>{t("details")}</summary><dl className="trip-facts">{r.address&&<div><dt>{t("address")}</dt><dd>{r.address}</dd></div>}</dl><p>{t(input.transport==="transit"?"transitPlan":input.transport==="car"?"carPlan":"anyPlan")}</p><p>{t("routeHelp")}</p></details>
    </article>;
  }
  const reset=()=>{setResult(null);setContextOpen(false);setCustomOpen(false);setSelectedPeriod(null);setChosenDates(null);setStep(0);setAnswers({});setDeck(createTripQuizDeck(deck));setInput(old=>({...old,interests:["anything"],companion:"friends",budget:"prefer-free",transport:"any"}));};
  const editContext=()=>{setResult(null);setStep(TRIP_QUIZ_CHOICES.length);setContextOpen(false);setCustomOpen(false);setSelectedPeriod(null);};
  const summary=[translate(locale,countries[input.country].name),input.zone?option[input.zone][locale]:null,option[input.companion][locale],...input.interests.map(value=>option[value][locale]),option[input.budget][locale],option[input.transport==="any"?"anyTransport":input.transport][locale]].filter(Boolean);
  if(result?.status==="ok")return <><TripHeader locale={locale}/><section className="trip-results" aria-labelledby="trip-result-heading">
    <div className="trip-result-head"><div className="trip-result-heading"><p className="trip-result-dates"><span>{t("selectedTripDates")}: </span><time dateTime={result.range.from}>{result.range.from}</time>{result.range.from!==result.range.to&&<> – <time dateTime={result.range.to}>{result.range.to}</time></>}</p><p className="trip-mood-label">{t("styleLabel")}</p><h2 ref={heading} tabIndex={-1} id="trip-result-heading">{tripMood(input.interests,locale)}</h2></div><div className="trip-result-meta"><span>{t("resultCount").replace("{count}",String(result.items.length))}</span><button className="play-link" onClick={editContext}>{t("editShort")}</button></div><details className="trip-summary-details"><summary>{t("context")}</summary><p className="trip-summary">{summary.join(" · ")}</p></details>{friendMood&&<aside className="trip-friend"><p>{tripShareCopy.friend[locale]}: <strong>{tripMoodTitle(friendMood,locale)}</strong></p><p>{tripShareCopy[friendMood===tripMoodId(input.interests)?"same":"different"][locale]}</p></aside>}<TripShareControls key={tripMoodId(input.interests)+":"+(result.items[0]?.id??"")} id={tripMoodId(input.interests)} locale={locale} destination={result.items[0]?{id:result.items[0].id,title:result.items[0].title,region:result.items[0].region,venue:result.items[0].venue}:undefined}/></div>
    {result.items.length?<><h3 className="trip-result-section-title">{tripShareCopy.destination[locale]}</h3>{result.items.map(recommendation)}</>:<div className="play-panel"><p role="status">{t("empty")}</p></div>}
    {result.limited&&<p>{t("limited")}</p>}
    {!!result.items.length&&<section className="play-panel"><h3>{t("before")}</h3><ul className="trip-checks"><li>{t("check1")}</li><li>{t("check2")}</li></ul></section>}
    <div className="trip-links"><button className="play-button" onClick={reset}>{t("edit")}</button><a className="play-link" href={countries[input.country].path+"?lang="+locale}>{t("more")} →</a></div>
    <nav className="trip-guide-links">{TRAVEL_GUIDE_PATHS.map(path=><a key={path} href={localizedPath(path,locale)}>{travelGuides[path].short[locale]} →</a>)}</nav><p className="trip-small">{t("disclaimer")}</p>
  </section></>;
  const scenario=dateStep?null:tripScenario(step,deck);
  const presetPeriods=["weekend","week","month"] as const;
  const rangeText=(range:ChosenTripDates)=>{
    const short=(date:string)=>range.from.slice(0,4)!==range.to.slice(0,4)?date:date.slice(5).replace("-",".");
    return range.from===range.to?short(range.from):`${short(range.from)} – ${short(range.to)}`;
  };
  const customRange=customOpen?tripRange({period:"custom",from:customFrom,to:customTo},localToday):null;

  return <div className="trip-conversation">
    <h1 className="trip-sr-only">{t("title")}</h1>
    {contextControls()}
    <section className="trip-survey" aria-labelledby="trip-step-heading">
      <div className="trip-stage" key={step} data-leaving={leavingChoice!==null}>
        <div className="trip-progress-dots" aria-hidden="true">{TRIP_QUIZ_CHOICES.map((_,i)=><span key={i} data-state={i<step?"done":i===step?"current":"upcoming"}/>)}</div>
        {dateStep?<>
          <h2 id="trip-step-heading" ref={heading} tabIndex={-1}>{t("dateQuestion")}</h2>
          <div className="trip-date-options" role="group" aria-labelledby="trip-step-heading">
            {presetPeriods.map(period=>{
              const range=tripRange({period,from:"",to:""},localToday);
              return range?<button key={period} className="trip-date-choice" type="button" data-period={period} aria-pressed={selectedPeriod===period&&!customOpen} disabled={busy} onClick={()=>choosePreset(period,range)}><strong>{option[period][locale]}</strong><span>{rangeText(range)}</span></button>:null;
            })}
            <button className="trip-date-choice" type="button" data-period="custom" aria-expanded={customOpen} aria-controls="trip-custom-dates" disabled={busy} onClick={()=>{if(!customOpen){setCustomFrom(chosenDates?.from&&chosenDates.from>=localToday?chosenDates.from:localToday);setCustomTo(chosenDates?.to&&chosenDates.to>=localToday?chosenDates.to:localToday);}setCustomOpen(open=>!open);setResult(null);}}><strong>{option.custom[locale]}</strong><span>{t("chooseDatesHint")}</span></button>
          </div>
          <div id="trip-custom-dates" hidden={!customOpen}>
            <form className="trip-date-form" onSubmit={e=>{e.preventDefault();if(customRange)submitDates(customRange,"custom");else setResult({status:"invalid"});}}>
              <div className="trip-date-grid"><label className="trip-label">{t("from")}<input type="date" required min={localToday} value={customFrom} disabled={busy} onChange={e=>{const value=e.target.value;setCustomFrom(value);if(customTo<value)setCustomTo(value);setResult(null);}}/></label><label className="trip-label">{t("to")}<input type="date" required min={customFrom||localToday} value={customTo} disabled={busy} onChange={e=>{setCustomTo(e.target.value);setResult(null);}}/></label><p className="trip-small">{t("dateHelp")}</p></div>
              <button type="submit" className="play-button" disabled={busy||!customRange}>{t("submit")}</button>
            </form>
          </div>
        </>:<>
          <h2 id="trip-step-heading" ref={heading} tabIndex={-1}><span className="trip-sr-only">{t("progress").replace("{current}",String(step+1)).replace("{total}",String(TRIP_QUIZ_CHOICES.length))}: </span>{scenario!.prompt[locale]}</h2>
          <div className="trip-quiz-answers" role="group" aria-labelledby="trip-step-heading">
            {TRIP_QUIZ_CHOICES[step].map(value=><button className="trip-answer" type="button" key={value} data-value={value} aria-pressed={(leavingChoice??answers[step])===value} disabled={busy} onClick={()=>answer(value)}>{scenario!.choices[value]?.[locale]??option[value][locale]}</button>)}
          </div>
        </>}
      </div>
      {pending&&<p className="trip-status" role="status">{t("loading")}</p>}
      {result?.status==="error"&&<p className="trip-status" role="alert">{t("error")}</p>}
      {result?.status==="invalid"&&!contextOpen&&<p className="trip-status" role="alert">{t("invalid")}</p>}
      <div className="trip-navigation">{step>0&&<button className="trip-back" type="button" disabled={busy} onClick={()=>{setStep(step-1);setResult(null);setContextOpen(false);}}>‹ {t("back")}</button>}</div>
    </section>
  </div>;
}
