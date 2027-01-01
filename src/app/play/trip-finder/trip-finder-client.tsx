"use client";
import { useState, useTransition, useRef, useEffect } from "react";
import { countries, COUNTRY_CODES, type CountryCode } from "@/lib/countries";
import { translate, type Locale } from "@/lib/i18n";
import { TRIP_ZONES, TRIP_INTERESTS, TRIP_COMPANIONS, TRIP_BUDGETS, TRIP_TRANSPORTS, TRIP_PERIODS, tripRange, type TripInput, type TripInterest, type TripRecommendation } from "@/lib/trip-finder";
import { todayInCountry } from "@/lib/events";
import { sendFilter } from "@/lib/analytics-client";
import { recommendTrips, type TripResult } from "./actions";
import { c, option } from "./copy";
import "./trip-finder.css";

type Props={locale:Locale;today:string};
export function TripFinder({locale,today}:Props){
  const t=<K extends Exclude<keyof typeof c,"steps">>(key:K)=>c[key][locale];
  const [input,setInput]=useState<TripInput>({country:"kr",zone:"",period:"weekend",from:today,to:today,interests:["anything"],companion:"friends",budget:"prefer-free",transport:"any",locale});
  const [step,setStep]=useState(0), [result,setResult]=useState<TripResult|null>(null), [pending,startTransition]=useTransition();
  const [shareStatus,setShareStatus]=useState(""),[manual,setManual]=useState("");
  const heading=useRef<HTMLHeadingElement>(null);
  const mounted=useRef(false);
  useEffect(()=>{if(mounted.current)heading.current?.focus();else mounted.current=true;},[step,result]);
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
        const response=await recommendTrips(input);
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
  function recommendation(r:TripRecommendation,index:number){
    const exact=r.matches.length>0;
    return <article className="trip-card" key={r.id}>
      <div className="trip-card-top"><span className="trip-rank">0{index+1}</span><span className="trip-badge">{exact?t(input.interests[0]==="anything"?"conditions":"exact"):t("discover")}</span>{r.free&&<span className="trip-badge trip-free">{t("free")}</span>}</div>
      <h3>{r.title}</h3>
      <p className="trip-place">{r.region}{r.venue&&r.venue!==r.region?" · "+r.venue:""}</p>
      {exact&&input.interests[0]!=="anything"?<div className="trip-chips">{r.matches.map(i=><span key={i}>{option[i][locale]}</span>)}</div>:!exact?<p className="trip-small">{t("fallback")}</p>:null}
      {r.companionHint&&<p className="trip-small">{input.companion==="family"?t("familyHint"):t("coupleHint")}</p>}
      <dl className="trip-facts"><div><dt>{t(r.dateMatch.kind==="listed"?"listedDates":"overlapDates")}</dt><dd>{r.dateMatch.kind==="listed"?r.dateMatch.dates.map((date,i)=><span key={date}>{i>0?" · ":""}<time dateTime={date}>{date}</time></span>):<><time dateTime={r.dateMatch.from}>{r.dateMatch.from}</time>{r.dateMatch.to!==r.dateMatch.from&&<> – <time dateTime={r.dateMatch.to}>{r.dateMatch.to}</time></>}</>}</dd></div><div><dt>{t("dates")}</dt><dd>{r.dateLabel}</dd></div><div><dt>{t("sourceTitle")}</dt><dd>{r.price||t("unknown")}</dd></div>{r.address&&<div><dt>{t("address")}</dt><dd>{r.address}</dd></div>}</dl>
      <p className="trip-small">{t(r.dateMatch.kind==="overlap"?"overlapNotice":"listedNotice")}</p>
      <div className="trip-links"><a className="play-button" href={r.href}>{t("map")} →</a><a className="play-link" href={r.sourceHref} target="_blank" rel="noopener noreferrer">{r.hasOfficial?t("official"):t("source")} ↗</a></div>
      <section className="trip-route" aria-label={t("directions")}><h4>{t("directions")}</h4><p>{t(input.transport==="transit"?"transitPlan":input.transport==="car"?"carPlan":"anyPlan")}</p>
        <div className="trip-links">{r.directionOptions.length?r.directionOptions.map(d=><a data-play-action="directions" className="play-link" key={d.label} href={d.href} target="_blank" rel="noopener noreferrer">{d.label==="google"?"Google Maps":d.label==="naver"?"Naver Map":"Kakao Map"} ↗</a>):<p>{t("routeMissing")}</p>}</div>
        <p className="trip-small">{t("routeHelp")}</p>
      </section>
    </article>;
  }
  if(result?.status==="ok")return <section className="trip-results" aria-labelledby="trip-result-heading">
    <div className="trip-result-head"><p className="play-kicker">{result.range.from} – {result.range.to}</p><h2 ref={heading} tabIndex={-1} id="trip-result-heading">{t("result")}</h2><p>{translate(locale,countries[input.country].name)} · {result.items.length} / 3</p></div>
    {result.items.length?result.items.map(recommendation):<div className="play-panel"><p role="status">{t("empty")}</p></div>}
    {result.limited&&<p>{t("limited")}</p>}
    {!!result.items.length&&<section className="play-panel"><h3>{t("before")}</h3><ul className="trip-checks"><li>{t("check1")}</li><li>{t("check2")}</li></ul></section>}
    <div className="trip-links"><button className="play-button" onClick={()=>{setResult(null);setStep(0);}}>{t("edit")}</button><a className="play-link" href={countries[input.country].path+"?lang="+locale}>{t("more")} →</a><button className="play-link" data-play-action="share" onClick={share}>{t("share")}</button></div>
    {shareStatus&&<p role="status">{shareStatus}</p>}{manual&&<input readOnly aria-label={t("share")} value={manual} onFocus={e=>e.target.select()}/>}
  </section>;
  return <section className="trip-survey play-panel" aria-labelledby="trip-step-heading">
    <div className="trip-progress" aria-label={`${step+1}/5`}><span>{step+1} / 5</span><div>{c.steps.map((_,i)=><span key={i} data-done={i<=step}/>)}</div></div>
    <h2 id="trip-step-heading" ref={heading} tabIndex={-1}>{c.steps[step][locale]}</h2>
    <form onSubmit={e=>{e.preventDefault();if(pending||!currentValid)return;if(step<4){if(step===0)sendFilter(locale,"play","trip-finder-start");setStep(step+1);setResult(null);}else submit();}}>
      <fieldset disabled={pending} className="trip-fieldset">
        {step===0&&<>
          <label className="trip-label">{t("country")}<select value={input.country} onChange={e=>setInput(old=>({...old,country:e.target.value as CountryCode,zone:""}))}>{COUNTRY_CODES.map(code=><option key={code} value={code}>{translate(locale,countries[code].name)}</option>)}</select></label>
          {input.country==="kr"&&<label className="trip-label">{t("zone")}<select value={input.zone} onChange={e=>update("zone",e.target.value as TripInput["zone"])}><option value="">{option.all[locale]}</option>{Object.keys(TRIP_ZONES).map(z=><option key={z} value={z}>{option[z as keyof typeof TRIP_ZONES][locale]}</option>)}</select></label>}
          <fieldset className="trip-fieldset"><legend className="trip-label">{t("period")}</legend>{choices("period",TRIP_PERIODS)}</fieldset>
          {input.period==="custom"&&<div className="trip-date-grid"><label className="trip-label">{t("from")}<input type="date" required value={input.from} onChange={e=>setInput(old=>({...old,from:e.target.value,to:old.to<e.target.value?e.target.value:old.to}))}/></label><label className="trip-label">{t("to")}<input type="date" required min={input.from} value={input.to} onChange={e=>update("to",e.target.value)}/></label><p className="trip-small">{t("dateHelp")}</p></div>}
        </>}
        {step===1&&<><p>{t("pickTwo")}</p><div className="trip-options">{TRIP_INTERESTS.map(value=><label className="trip-option" key={value} data-selected={input.interests.includes(value)}>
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
  </section>;
}
