"use client";
import { useState } from "react";
import type { Locale } from "@/lib/i18n";
import { tripShareCopy as copy, tripMoodTitle, tripSharePath, tripShareImage, type TripMoodId } from "@/lib/trip-share";

export function TripShareControls({id,locale,destination}:{id:TripMoodId;locale:Locale;destination?:{id:string;title:string;region:string;venue:string|null}}){
  const [status,setStatus]=useState("");
  const [manual,setManual]=useState("");
  const [busy,setBusy]=useState(false);
  const [saving,setSaving]=useState(false);
  const title=tripMoodTitle(id,locale);
  const link=(moodOnly=false)=>new URL(tripSharePath(id,locale,moodOnly?undefined:destination?.id),location.origin).href;
  async function copyLink(moodOnly=false){
    setStatus("");setManual("");
    const url=link(moodOnly);
    try{await navigator.clipboard.writeText(url);setStatus(copy.copied[locale]);}
    catch{setManual(url);setStatus(copy.manual[locale]);}
  }
  async function share(moodOnly=false){
    if(busy)return;
    const data={title:`${copy.title[locale]} · ${title}`,text:destination&&!moodOnly?`${copy.destination[locale]}: ${destination.title}　 ${copy.challenge[locale]}`:copy.challenge[locale],url:link(moodOnly)};
    setStatus("");setManual("");
    if(typeof navigator.share==="function"&&(!navigator.canShare||navigator.canShare(data))){
      setBusy(true);
      try{await navigator.share(data);return;}
      catch(error){if(error instanceof DOMException&&error.name==="AbortError")return;}
      finally{setBusy(false);}
    }
    await copyLink(moodOnly);
  }
  async function saveDestination(){
    if(!destination||saving)return;
    setSaving(true);setStatus("");
    try{
      // Same-origin, pre-rendered mood artwork + public event title and place.
      // We intentionally do not fetch or rasterize third-party poster images.
      const image=new Image();image.src=tripShareImage(id,locale);await image.decode();
      await document.fonts?.ready;
      const canvas=document.createElement("canvas");canvas.width=1200;canvas.height=940;
      const context=canvas.getContext("2d");if(!context)throw new Error("Canvas unavailable");const ctx:CanvasRenderingContext2D=context;
      ctx.fillStyle="#fafbf9";ctx.fillRect(0,0,1200,940);ctx.drawImage(image,0,0,1200,630);
      ctx.fillStyle="#315e3d";ctx.fillRect(0,630,1200,310);
      const font=(weight:number,size:number)=>`${weight} ${size}px "Pretendard Variable", Pretendard, "Noto Sans KR", sans-serif`;
      function lines(text:string,size:number,maxWidth:number){ctx.font=font(700,size);const rows:string[]=[];let row="";for(const char of Array.from(text)){if(row&&ctx.measureText(row+char).width>maxWidth){rows.push(row);row=char;}else row+=char;}if(row)rows.push(row);return rows;}
      ctx.fillStyle="#dceadc";ctx.font=font(600,30);ctx.fillText(copy.destination[locale],70,697);
      let size=52,rows=lines(destination.title,size,1060);while(rows.length>2&&size>30){size-=3;rows=lines(destination.title,size,1060);}
      if(rows.length>2){rows=rows.slice(0,2);while(ctx.measureText(rows[1]+"…").width>1060)rows[1]=rows[1].slice(0,-1);rows[1]+="…";}
      ctx.fillStyle="#fff";ctx.font=font(700,size);rows.forEach((row,i)=>ctx.fillText(row,70,765+i*(size+13)));
      ctx.font=font(500,29);ctx.fillStyle="#dceadc";let place=[destination.region,destination.venue&&destination.venue!==destination.region?destination.venue:null].filter(Boolean).join(" · ");while(ctx.measureText(place).width>1040)place=place.slice(0,-1);ctx.fillText(place,70,900);
      const blob=await new Promise<Blob|null>(resolve=>canvas.toBlob(resolve,"image/jpeg",.9));if(!blob)throw new Error("Card export failed");
      const url=URL.createObjectURL(blob);const a=document.createElement("a");a.href=url;a.download=`lukemap-${id}-destination.jpg`;a.click();window.setTimeout(()=>URL.revokeObjectURL(url),1000);
    }catch{setStatus(copy.downloadError[locale]);}
    finally{setSaving(false);}
  }
  return <section className="trip-share-controls" aria-label={copy.share[locale]}>
    <div className="trip-share-actions"><button type="button" className="play-button" data-play-action="share" disabled={busy} onClick={()=>share()}>{copy.share[locale]}</button><button type="button" className="play-link" data-play-action="share" onClick={()=>copyLink()}>{copy.copy[locale]}</button></div>
    {destination&&<p className="trip-share-destination">{copy.destination[locale]}: {destination.title}</p>}<details className="trip-share-card"><summary>{copy.card[locale]}</summary><p>{copy.privacy[locale]}</p>{destination&&<button type="button" className="play-link" data-play-action="share" onClick={()=>share(true)}>{copy.moodOnly[locale]}</button>}<img src={tripShareImage(id,locale)} alt={`${copy.title[locale]} · ${title}`} width={1200} height={630} loading="lazy"/>{destination&&<div className="trip-share-preview-destination"><strong>{destination.title}</strong><span>{destination.region}{destination.venue&&destination.venue!==destination.region?` · ${destination.venue}`:""}</span></div>}{destination&&<button type="button" className="play-button" data-play-action="share" disabled={saving} onClick={saveDestination}>{copy.saveDestination[locale]}</button>}<a className="play-link" data-play-action="share" href={tripShareImage(id,locale)} download={`lukemap-${id}.jpg`}>{copy.save[locale]}</a></details>
    {status&&<p role="status" className="trip-share-status">{status}</p>}{manual&&<input className="trip-share-url" readOnly aria-label={copy.copy[locale]} value={manual} onFocus={e=>e.target.select()}/>}
  </section>;
}
