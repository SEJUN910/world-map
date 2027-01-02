import { guideMetadata, TravelGuide } from "./guide";
const path="/play/travel-ideas";
export const dynamic="force-dynamic";
export const generateMetadata=()=>guideMetadata(path);
export default function Page(){return <TravelGuide path={path}/>;}
