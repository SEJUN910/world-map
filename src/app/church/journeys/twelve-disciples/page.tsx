import { ReadingGuide, readingMetadata } from "@/components/reading-guide";

export const dynamic = "force-dynamic";
const path = "/church/journeys/twelve-disciples";
export const generateMetadata = () => readingMetadata(path);
export default function TwelveDisciplesPage() {
  return <ReadingGuide path={path} />;
}
