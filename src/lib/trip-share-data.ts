import "server-only";
import { cache } from "react";
import { publicClient } from "./event-repository";
import { isEventId, todayInCountry } from "./events";
import { isCountryCode } from "./countries";

// Re-check publication and dates using the existing anonymous/RLS client.
// Only project the public card's fields, and never reveal an unpublished event.
export const sharedTripDestination=cache(async (id:string)=>{
  if(!isEventId(id))return null;
  try{
    const {data,error}=await publicClient().from("events")
      .select("id,country_code,title,region,region_code,venue,start_date,end_date,date_approximate,event_status,source_image_url,source_image_credit,event_images(storage_path)")
      .eq("id",id).eq("publication_status","published").eq("event_status","scheduled").eq("date_approximate",false).abortSignal(AbortSignal.timeout(2500)).maybeSingle();
    if(error||!data||data.id!==id||!isCountryCode(data.country_code)||!data.start_date||data.date_approximate||data.event_status!=="scheduled"||(data.end_date??data.start_date)<todayInCountry(data.country_code))return null;
    const hasPoster=!!data.source_image_url||(Array.isArray(data.event_images)?data.event_images.length>0:!!data.event_images);
    return {id:data.id,title:data.title,countryCode:data.country_code,region:data.region,regionCode:data.region_code,venue:data.venue,startDate:data.start_date,endDate:data.end_date,poster:hasPoster?`/images/events/${data.id}`:null,credit:hasPoster?data.source_image_credit:null};
  }catch{return null;}
});
