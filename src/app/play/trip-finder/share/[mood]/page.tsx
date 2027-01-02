import Link from "next/link";
import { notFound } from "next/navigation";
import { getLocale } from "@/lib/i18n/server";
import { absoluteUrl, pageMetadata, localizedPath, regionPath } from "@/lib/seo";
import { isEventId, eventPath } from "@/lib/events";
import { countries } from "@/lib/countries";
import { tripShareCopy as c, tripMoodTitle, tripShareImage, isTripMoodId } from "@/lib/trip-share";
import { sharedTripDestination } from "@/lib/trip-share-data";
import "./share-page.css";
import { SharedPoster } from "./shared-poster";

export const dynamic="force-dynamic";
type Props={params:Promise<{mood:string}>;searchParams:Promise<{event?:string|string[]}>};
async function selectDestination(searchParams:Props["searchParams"]){
  const {event}=await searchParams;
  return {requested:isEventId(event),destination:isEventId(event)?await sharedTripDestination(event):null};
}
export async function generateMetadata({params,searchParams}:Props){
  const {mood}=await params;
  if(!isTripMoodId(mood))return {robots:{index:false,follow:false}};
  const locale=await getLocale();const {destination}=await selectDestination(searchParams);
  const title=`${c.title[locale]} · ${tripMoodTitle(mood,locale)}`;
  const description=destination?`${c.destination[locale]}: ${destination.title} (${destination.region}). ${c.invite[locale]}`:c.invite[locale];
  const metadata=pageMetadata({title,description,path:`/play/trip-finder/share/${mood}`,locale,values:destination?{event:destination.id}:{},image:tripShareImage(mood,locale),imageSize:{width:1200,height:630},noindex:true});
  // Prefer the event’s existing registered poster for destination links,
  // while keeping the generated mood card as an additional preview candidate.
  if(destination?.poster&&metadata.openGraph&&"images" in metadata.openGraph){
    const images=metadata.openGraph.images;
    metadata.openGraph.images=[{url:absoluteUrl(destination.poster),alt:destination.title},...(Array.isArray(images)?images:images?[images]:[])];
  }
  return metadata;
}
export default async function SharedTripMood({params,searchParams}:Props){
  const {mood}=await params;
  if(!isTripMoodId(mood))notFound();
  const locale=await getLocale();const title=tripMoodTitle(mood,locale);const {requested,destination}=await selectDestination(searchParams);
  return <main className="play-shell shared-trip" id="main" lang={locale}>
    <p className="shared-trip-eyebrow">{c.title[locale]}</p>
    <h1>{title}</h1>
    {destination?<article className="shared-destination"><p className="shared-destination-label">{c.sharedDestination[locale]}</p><div className="shared-destination-main">
      <SharedPoster url={destination.poster} credit={destination.credit} locale={locale}/>
      <div><h2>{destination.title}</h2><p>{destination.region}{destination.venue&&destination.venue!==destination.region?` · ${destination.venue}`:""}</p><p className="shared-destination-date"><time dateTime={destination.startDate}>{destination.startDate}</time>{destination.endDate&&destination.endDate!==destination.startDate&&<> – <time dateTime={destination.endDate}>{destination.endDate}</time></>}</p><Link className="play-link" href={eventPath(destination,locale)}>{c.destinationLink[locale]} →</Link> <Link className="play-link" href={localizedPath(destination.countryCode==="kr"&&destination.regionCode?regionPath(destination.regionCode):countries[destination.countryCode].path,locale)}>{c.browse[locale]} →</Link></div>
    </div><p className="shared-destination-note">{c.destinationNotice[locale]}</p></article>:requested?<p className="shared-trip-note">{c.unavailable[locale]}</p>:null}
    <p className="shared-trip-intro">{c.invite[locale]}</p>
    <Link className="play-button shared-trip-start" href={localizedPath("/play/trip-finder",locale,{with:mood})}>{c.compare[locale]} →</Link>
    <p className="shared-trip-note">{c.disclaimer[locale]}</p>
  </main>;
}
