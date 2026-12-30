import { GuideIndex, indexMetadata } from "@/components/guide-index";

export const dynamic = "force-dynamic";

export function generateMetadata() { return indexMetadata(false); }
export default function Page() { return <GuideIndex church={false} />; }
