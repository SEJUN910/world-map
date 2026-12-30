import { ReadingGuide, readingMetadata } from "@/components/reading-guide";

export const dynamic = "force-dynamic";
const path = "/church/journeys/easter";
export const generateMetadata = () => readingMetadata(path);
export default function EasterPage() {
  return <ReadingGuide path={path} />;
}
