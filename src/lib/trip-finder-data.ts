import "server-only";
import { unstable_cache } from "next/cache";
import { publicClient } from "./event-repository";
import { EVENT_CATEGORIES } from "./event-categories";
import { isCountryCode, type CountryCode } from "./countries";
import { TRIP_ZONES, type TripCandidate, type TripZone } from "./trip-finder";

const LIMIT_PER_CATEGORY=250;
// Balanced per-category pool rather than first 60 overall. Up to 1,000 projected public rows.
// Keyed by date and destination only. Answers, budget and travel method are not cache keys.
async function readPool(country:CountryCode,zone:TripZone,from:string,to:string) {
  const results=await Promise.all(EVENT_CATEGORIES.map(async category=>{
    let query=publicClient().from("events").select("id,title,country_code,region,region_code,venue,address,latitude,longitude,start_date,end_date,date_approximate,event_status,category,tags,price_info,official_url,source_url")
      .eq("publication_status","published").eq("event_status","scheduled").eq("date_approximate",false).eq("country_code",country).eq("category",category)
      .lte("start_date",to).or(`end_date.gte.${from},and(end_date.is.null,start_date.gte.${from})`);
    if(zone)query=query.in("region_code",TRIP_ZONES[zone]);
    const {data,error}=await query.order("start_date",{ascending:false}).order("id").limit(LIMIT_PER_CATEGORY+1).abortSignal(AbortSignal.timeout(5500));
    if(error)throw new Error("Trip lookup unavailable");
    return data??[];
  }));
  const items:TripCandidate[]=results.flatMap(rows=>rows.slice(0,LIMIT_PER_CATEGORY).flatMap(row=>!isCountryCode(row.country_code)||!row.start_date?[]:[{
    id:row.id,title:row.title,country:row.country_code,region:row.region,regionCode:row.region_code,venue:row.venue,address:row.address,
    latitude:row.latitude,longitude:row.longitude,startDate:row.start_date,endDate:row.end_date,approximate:row.date_approximate,status:row.event_status,
    category:row.category,tags:row.tags??[],price:row.price_info,official:row.official_url,source:row.source_url,
  }]));
  return {items,limited:results.some(rows=>rows.length>LIMIT_PER_CATEGORY)};
}
export const tripPool=unstable_cache(readPool,["trip-finder-pool-v1"],{revalidate:300});

// Fetch media only for ranked results. Missing images or a failed media query
// must never block recommendations. The existing public event image route
// checks publication status and serves the original without cropping.
export async function tripPosters(ids:string[]) {
  if(!ids.length) return new Map<string,string|null>();
  const {data,error}=await publicClient().from("events")
    .select("id,source_image_url,source_image_credit,event_images(storage_path)")
    .in("id",ids.slice(0,3)).eq("publication_status","published")
    .abortSignal(AbortSignal.timeout(2200));
  if(error) return new Map<string,string|null>();
  return new Map((data??[]).filter(row=>!!row.source_image_url || (Array.isArray(row.event_images) ? row.event_images.length>0 : !!row.event_images)).map(row=>[row.id,row.source_image_credit] as const));
}
