import Link from "next/link";
import type { Locale } from "@/lib/i18n";
import type { CountryCode } from "@/lib/countries";
import { localizedPath } from "@/lib/seo";
import type { TripZone } from "@/lib/trip-finder";
import "./lookkok-entry.css";

export function LookKokMark({className=""}:{className?:string}){
  return <svg className={className} width="28" height="28" viewBox="0 0 32 32" fill="none" aria-hidden="true">
    <path d="M16 28S6.5 19.7 6.5 12.7a9.5 9.5 0 0 1 19 0C25.5 19.7 16 28 16 28Z" fill="#d7ed9a" stroke="#1d4b35" strokeWidth="1.6" strokeLinejoin="round"/>
    <path d="m16 7 1.5 4.7 4.6 1.6-4.6 1.5L16 19l-1.5-4.2-4.6-1.5 4.6-1.6L16 7Z" fill="#234e39"/>
    <path d="M25 3.5v5M22.5 6h5" stroke="#d7ed9a" strokeWidth="1.8" strokeLinecap="round"/>
  </svg>;
}
export const lookKokName={ko:"룩콕",en:"LookKok","zh-TW":"LookKok"} as const;
const subtitle={ko:"내 여행지 찾기",en:"Find my trip","zh-TW":"找我的旅行地點"} as const;
export function LookKokEntry({locale,country,zone="",variant,className=""}:{locale:Locale;country?:CountryCode;zone?:TripZone;variant:"home"|"home-compact"|"map"|"map-compact";className?:string}){
  const href=localizedPath("/play/trip-finder",locale,{country:country==="kr"&&!zone?undefined:country,zone:country==="kr"?zone:undefined});
  return <Link prefetch={false} className={`lookkok-entry lookkok-entry--${variant} ${className}`.trim()} href={href} aria-label={`${lookKokName[locale]} · ${subtitle[locale]}`}>
    <span className="lookkok-entry__mark"><LookKokMark/></span><span className="lookkok-entry__words"><strong>{lookKokName[locale]}</strong><small>{subtitle[locale]}</small></span><span className="lookkok-entry__arrow" aria-hidden="true">→</span>
  </Link>;
}
