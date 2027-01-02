"use client";
import { useState } from "react";
import type { Locale } from "@/lib/i18n";
export function SharedPoster({url,credit,locale}:{url:string|null;credit:string|null;locale:Locale}){
  const [failed,setFailed]=useState(false);
  return <figure>{url&&!failed?<><img src={url} alt="" width={150} height={200} loading="lazy" referrerPolicy="no-referrer" onError={()=>setFailed(true)}/>{credit&&<figcaption>{credit}</figcaption>}</>:<div className="shared-poster-missing">{({ko:"등록 사진 없음",en:"No listing image","zh-TW":"無刊載圖片"})[locale]}</div>}</figure>;
}
