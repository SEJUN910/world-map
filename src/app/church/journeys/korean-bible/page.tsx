import { ReadingGuide, readingMetadata } from "@/components/reading-guide";

export const dynamic = "force-dynamic";
const path = "/church/journeys/korean-bible";
export const generateMetadata = () => readingMetadata(path);
export default function KoreanBiblePage() {
  return <ReadingGuide path={path} />;
}
