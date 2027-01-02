"use server";
import { todayInCountry } from "@/lib/events";
import { parseTripInput, tripRange, rankTrips, type TripRecommendation } from "@/lib/trip-finder";
import { tripPool, tripPosters } from "@/lib/trip-finder-data";
export type TripCardResult = TripRecommendation & {poster:string|null;credit:string|null};
export type TripResult = {status:"ok";range:{from:string;to:string};items:TripCardResult[];limited:boolean} | {status:"invalid"|"error"};
export async function recommendTrips(raw:unknown):Promise<TripResult>{
  const input=parseTripInput(raw);
  if(!input)return {status:"invalid"};
  const range=tripRange(input,todayInCountry(input.country));
  if(!range)return {status:"invalid"};
  try{
    const pool=await tripPool(input.country,input.zone,range.from,range.to);
    const ranked=rankTrips(pool.items,input,range);
    const posters=await tripPosters(ranked.map(item=>item.id)).catch(()=>new Map<string,string|null>());
    const items=ranked.map(item=>({...item,poster:posters.has(item.id)?"/images/events/"+encodeURIComponent(item.id):null,credit:posters.get(item.id)??null}));
    return {status:"ok",range,items,limited:pool.limited};
  }catch{return {status:"error"};}
}
