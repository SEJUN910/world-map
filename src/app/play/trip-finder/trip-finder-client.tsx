"use client";
import { useState, useTransition, useRef, useEffect } from "react";
import { countries, COUNTRY_CODES, type CountryCode } from "@/lib/countries";
import { translate, type Locale } from "@/lib/i18n";
import { TRIP_ZONES, TRIP_INTERESTS, TRIP_COMPANIONS, TRIP_BUDGETS, TRIP_TRANSPORTS, TRIP_PERIODS, tripRange, type TripInput, type TripInterest } from "@/lib/trip-finder";
import { todayInCountry } from "@/lib/events";
import { sendFilter } from "@/lib/analytics-client";
import { recommendTrips, type TripResult, type TripCardResult } from "./actions";
import { c, option } from "./copy";
import "./trip-finder.css";

type Props={locale:Locale;today:string};
const categoryKey=(category:string)=>category==="festival"?"categoryFestival":category==="exhibition"?"categoryExhibition":category==="performance"?"categoryPerformance":"categoryOther";
function TripPoster({item,locale}:{item:TripCardResult;locale:Locale}){
  const [failed,setFailed]=useState(false);
  return <figure className="trip-poster" data-category={item.category}>
    {item.poster&&!failed?<><img src={item.poster} alt="" width={240} height={320} loading="lazy" decoding="async" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>{item.credit&&<figcaption>{c.credit[locale]}: {item.credit}</figcaption>}</>:<div className="trip-poster__fallback">
      <svg viewBox="0 0 80 80" fill="none" aria-hidden="true"><circle cx="40" cy="40" r="31" stroke="currentColor" opacity=".24" strokeWidth="1.5"/><ellipse cx="40" cy="40" rx="16" ry="31" stroke="currentColor" opacity=".18"/><path d="M10 40h60M18 24h44M18 56h44" stroke="currentColor" opacity=".18"/><path d="M29 30a11 11 0 1 1 22 0c0 9-11 20-11 20S29 39 29 30Z" fill="currentColor"/><circle cx="40" cy="30" r="4" fill="#fff"/><path d="M21 58c13-9 27-9 38-2" stroke="currentColor" strokeWidth="2" strokeDasharray="3 4" strokeLinecap="round"/></svg>
      <span>{c.noPhoto[locale]}</span>
    </div>}
  </figure>;
}
function TripHeader({locale,compact}:{locale:Locale;compact:boolean}){
  return <header className="trip-header" data-compact={compact}><div><p className="play-kicker">{c.kicker[locale]}</p><h1>{c.title[locale]}</h1><p className="trip-intro">{c.intro[locale]}</p></div><svg viewBox="0 0 180 130" aria-hidden="true" fill="none"><rect x="10" y="8" width="160" height="114" rx="24" fill="#dff0e7"/><path d="M32 25 75 38 110 20 148 37v66l-38-15-35 18-43-15z" fill="#f8f6d9" stroke="#a2c6b5" strokeWidth="2"/><path d="M75 38v68m35-86v68M42 77c32-28 54 2 86-30" stroke="#6c9d8a" strokeWidth="3" strokeDasharray="5 5"/><path d="M104 29a19 19 0 0 1 38 0c0 15-19 34-19 34s-19-19-19-34Z" fill="#db754d"/><circle cx="123" cy="29" r="7" fill="white"/><circle cx="44" cy="78" r="7" fill="#183253"/></svg></header>;
}
export function TripFinder({locale,today}:Props){
  const t=<K extends Exclude<keyof typeof c,"steps">>(key:K)=>c[key][locale];
  const [input,setInput]=useState<TripInput>({country:"kr",zone:"",period:"weekend",from:today,to:today,interests:["anything"],companion:"friends",budget:"prefer-free",transport:"any",locale});
  const [step,setStep]=useState(0), [result,setResult]=useState<TripResult|null>(null), [pending,startTransition]=useTransition();
  const [shareStatus,setShareStatus]=useState(""),[manual,setManual]=useState("");
  const heading=useRef<HTMLHeadingElement>(null);
  const mounted=useRef(false);
  useEffect(()=>{if(mounted.current){heading.current?.focus({preventScroll:true});window.scrollTo({top:0,behavior:"instant"});}else mounted.current=true;},[step,result]);
  function update<K extends keyof TripInput>(key:K,value:TripInput[K]){setInput(old=>({...old,[key]:value}));}
  function pickInterest(value:TripInterest){
    setInput(old=>{
      let items=old.interests.filter(i=>i!=="anything");
      if(value==="anything")items=[];
      else if(items.includes(value))items=items.filter(i=>i!==value);
      else if(items.length<2)items.push(value);
      return {...old,interests:items.length?items:["anything"]};
    });
  }
  const dateRangeValid=!!tripRange(input,todayInCountry(input.country));
  const currentValid=step!==0||dateRangeValid;
  function submit(){
    setShareStatus("");setManual("");
    startTransition(async()=>{
      try{
        const response=await recommendTrips({...input,locale});
        setResult(response);
        if(response.status==="ok"&&response.items.length)sendFilter(locale,"play","trip-finder-complete");
      }catch{setResult({status:"error"});}
    });
  }
  async function share(){
    const url=new URL(location.pathname,location.origin);url.searchParams.set("lang",locale);
    setManual("");setShareStatus("");
    try{if(navigator.share){await navigator.share({title:t("title"),url:url.href});return;}}catch(e){if(e instanceof DOMException&&e.name==="AbortError")return;}
    try{await navigator.clipboard.writeText(url.href);setShareStatus(t("copy"));}
    catch{setShareStatus(t("copyFail"));setManual(url.href);}
  }
  function choices<K extends "period"|"companion"|"budget"|"transport">(key:K,values:readonly TripInput[K][]){
    return <div className="trip-options">{values.map(value=><label key={value} className="trip-option" data-selected={input[key]===value}>
      <input type="radio" name={key} value={value} checked={input[key]===value} onChange={()=>update(key,value)} disabled={pending}/>
      <span>{option[value==="any"&&key==="transport"?"anyTransport":value][locale]}</span>
    </label>)}</div>;
  }
  function recommendation(r:TripCardResult,index:number){
    const exact=r.matches.length>0;
    return <article className="trip-card" key={r.id}>
      <div className="trip-card-overview">
        <TripPoster key={r.id+"|"+r.poster} item={r} locale={locale}/>
        <div className="trip-card-identity">
          <div className="trip-card-top"><span className="trip-rank">{String(index+1).padStart(2,"0")}</span><span className="trip-badge">{t(categoryKey(r.category))}</span>{r.free&&<span className="trip-badge trip-free">{t("free")}</span>}</div>
          <h3>{r.title}</h3><p className="trip-place">{r.region}{r.venue&&r.venue!==r.region?" · "+r.venue:""}</p>
          <span className="trip-match" data-match={exact}>{exact?t(input.interests[0]==="anything"?"conditions":"exact"):t("discover")}</span>
          {exact&&input.interests[0]!=="anything"&&<div className="trip-chips">{r.matches.map(i=><span key={i}>{option[i][locale]}</span>)}</div>}
        </div>
      </div>
      {!exact&&<p className="trip-match-note">{t("fallback")}</p>}
      {r.companionHint&&<p className="trip-match-note">✓ {input.companion==="family"?t("familyHint"):t("coupleHint")}</p>}
      <dl className="trip-facts trip-facts--summary"><div><dt>{t(r.dateMatch.kind==="listed"?"listedDates":"overlapDates")}</dt><dd>{r.dateMatch.kind==="listed"?r.dateMatch.dates.map((date,i)=><span key={date}>{i>0?" · ":""}<time dateTime={date}>{date}</time></span>):<><time dateTime={r.dateMatch.from}>{r.dateMatch.from}</time>{r.dateMatch.to!==r.dateMatch.from&&<> – <time dateTime={r.dateMatch.to}>{r.dateMatch.to}</time></>}</>}</dd></div><div><dt>{t("sourceTitle")}</dt><dd>{r.price||t("unknown")}</dd></div></dl>
      <p className="trip-notice">{t(r.dateMatch.kind==="overlap"?"overlapNotice":"listedNotice")}</p>
      <div className="trip-links trip-primary-links"><a className="play-button" href={r.href}>{t("map")} →</a><a className="play-link" href={r.sourceHref} target="_blank" rel="noopener noreferrer">{r.hasOfficial?t("official"):t("source")} ↗</a></div>
      <section className="trip-route" aria-label={t("directions")}><h4>{t("directions")} <span>{option[input.transport==="any"?"anyTransport":input.transport][locale]}</span></h4>
        <div className="trip-links">{r.directionOptions.length?r.directionOptions.map(d=><a data-play-action="directions" className="play-link" key={d.label} href={d.href} target="_blank" rel="noopener noreferrer">{d.label==="google"?"Google Maps":d.label==="naver"?({ko:"네이버 지도",en:"Naver Map","zh-TW":"Naver 地圖"}[locale]):({ko:"카카오맵",en:"Kakao Map","zh-TW":"Kakao 地圖"}[locale])} ↗</a>):<p>{t("routeMissing")}</p>}</div>
      </section>
      <details className="trip-detail"><summary>{t("details")}</summary><dl className="trip-facts"><div><dt>{t("dates")}</dt><dd>{r.dateLabel}</dd></div>{r.address&&<div><dt>{t("address")}</dt><dd>{r.address}</dd></div>}</dl><p>{t(input.transport==="transit"?"transitPlan":input.transport==="car"?"carPlan":"anyPlan")}</p><p>{t("routeHelp")}</p></details>
    </article>;
  }
  const reset=()=>{setResult(null);setStep(0);};
  const summary=[translate(locale,countries[input.country].name),input.zone?option[input.zone][locale]:null,option[input.companion][locale],...input.interests.map(value=>option[value][locale]),option[input.budget][locale],option[input.transport==="any"?"anyTransport":input.transport][locale]].filter(Boolean);
  if(result?.status==="ok")return <><TripHeader locale={locale} compact/><section className="trip-results" aria-labelledby="trip-result-heading">
    <div className="trip-result-head"><p className="play-kicker">{result.range.from} – {result.range.to}</p><h2 ref={heading} tabIndex={-1} id="trip-result-heading">{t("result")}</h2><div className="trip-result-meta"><span>{t("resultCount")} {result.items.length} / 3</span><button className="play-link" onClick={reset}>{t("editShort")} ↗</button></div><div className="trip-summary">{summary.map((value,index)=><span key={index}>{value}</span>)}</div></div>
    {result.items.length?result.items.map(recommendation):<div className="play-panel"><p role="status">{t("empty")}</p></div>}
    {result.limited&&<p>{t("limited")}</p>}
    {!!result.items.length&&<section className="play-panel"><h3>{t("before")}</h3><ul className="trip-checks"><li>{t("check1")}</li><li>{t("check2")}</li></ul></section>}
    <div className="trip-links"><button className="play-button" onClick={reset}>{t("edit")}</button><a className="play-link" href={countries[input.country].path+"?lang="+locale}>{t("more")} →</a><button className="play-link" data-play-action="share" onClick={share}>{t("share")}</button></div>
    {shareStatus&&<p role="status">{shareStatus}</p>}{manual&&<input readOnly aria-label={t("share")} value={manual} onFocus={e=>e.target.select()}/>}
  </section></>;
  return <><TripHeader locale={locale} compact={step>0}/><section className="trip-survey play-panel" aria-labelledby="trip-step-heading">
    <div className="trip-progress" aria-label={`${step+1}/5`}><span>STEP {String(step+1).padStart(2,"0")} <small>/ 05</small></span><div>{c.steps.map((_,i)=><span key={i} data-done={i<=step}/>)}</div></div>
    <h2 id="trip-step-heading" ref={heading} tabIndex={-1}>{c.steps[step][locale]}</h2>
    <form onSubmit={e=>{e.preventDefault();if(pending||!currentValid)return;if(step<4){if(step===0)sendFilter(locale,"play","trip-finder-start");setStep(step+1);setResult(null);}else submit();}}>
      <fieldset disabled={pending} className="trip-fieldset">
        {step===0&&<>
          <div className="trip-location-grid"><label className="trip-label">{t("country")}<select value={input.country} onChange={e=>setInput(old=>({...old,country:e.target.value as CountryCode,zone:""}))}>{COUNTRY_CODES.map(code=><option key={code} value={code}>{translate(locale,countries[code].name)}</option>)}</select></label>
          {input.country==="kr"&&<label className="trip-label">{t("zone")}<select value={input.zone} onChange={e=>update("zone",e.target.value as TripInput["zone"])}><option value="">{option.all[locale]}</option>{Object.keys(TRIP_ZONES).map(z=><option key={z} value={z}>{option[z as keyof typeof TRIP_ZONES][locale]}</option>)}</select></label>}</div>
          <fieldset className="trip-fieldset"><legend className="trip-label">{t("period")}</legend>{choices("period",TRIP_PERIODS)}</fieldset>
          {input.period==="custom"&&<div className="trip-date-grid"><label className="trip-label">{t("from")}<input type="date" required value={input.from} onChange={e=>setInput(old=>({...old,from:e.target.value,to:old.to<e.target.value?e.target.value:old.to}))}/></label><label className="trip-label">{t("to")}<input type="date" required min={input.from} value={input.to} onChange={e=>update("to",e.target.value)}/></label><p className="trip-small">{t("dateHelp")}</p></div>}
        </>}
        {step===1&&<><p className="trip-step-hint">{t("pickTwo")}</p><div className="trip-options trip-options--interests">{TRIP_INTERESTS.map(value=><label className="trip-option" key={value} data-selected={input.interests.includes(value)}>
          <input type="checkbox" checked={input.interests.includes(value)} disabled={pending||(value!=="anything"&&input.interests.length>=2&&!input.interests.includes(value))} onChange={()=>pickInterest(value)}/><span>{option[value][locale]}</span></label>)}</div></>}
        {step===2&&choices("companion",TRIP_COMPANIONS)}
        {step===3&&choices("budget",TRIP_BUDGETS)}
        {step===4&&choices("transport",TRIP_TRANSPORTS)}
      </fieldset>
      {step===0&&!dateRangeValid&&<p role="alert">{t("invalid")}</p>}
      {pending&&<p role="status">{t("loading")}</p>}
      {result&&<p role="alert">{t(result.status==="error"?"error":"invalid")}</p>}
      <div className="trip-navigation">{step>0&&<button className="play-link" type="button" disabled={pending} onClick={()=>{setStep(step-1);setResult(null);}}>{t("back")}</button>}
        <button className="play-button" type="submit" disabled={pending||!currentValid}>{step===4?t("submit"):t("next")} →</button></div>
    </form>
  </section></>;
}
