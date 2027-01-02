import { guideMetadata, TravelGuide } from "../travel-ideas/guide";
const path="/play/family-weekend";
export const dynamic="force-dynamic";
export const generateMetadata=()=>guideMetadata(path);
export default function Page(){return <TravelGuide path={path}/>;}
