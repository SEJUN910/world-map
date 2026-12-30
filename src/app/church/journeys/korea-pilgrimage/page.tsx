import { ReadingGuide, readingMetadata } from "@/components/reading-guide";

export const dynamic = "force-dynamic";
const path = "/church/journeys/korea-pilgrimage";
export const generateMetadata = () => readingMetadata(path);
export default function KoreaPilgrimagePage() {
  return <ReadingGuide path={path} />;
}
