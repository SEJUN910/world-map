"use server";
import { todayInCountry } from "@/lib/events";
import { parseTripInput, tripRange, rankTrips, type TripRecommendation } from "@/lib/trip-finder";
import { tripPool } from "@/lib/trip-finder-data";
export type TripResult = {status:"ok";range:{from:string;to:string};items:TripRecommendation[];limited:boolean} | {status:"invalid"|"error"};
export async function recommendTrips(raw:unknown):Promise<TripResult>{
  const input=parseTripInput(raw);
  if(!input)return {status:"invalid"};
  const range=tripRange(input,todayInCountry(input.country));
  if(!range)return {status:"invalid"};
  try{
    const pool=await tripPool(input.country,input.zone,range.from,range.to);
    const items=rankTrips(pool.items,input,range);
    return {status:"ok",range,items,limited:pool.limited};
  }catch{return {status:"error"};}
}
