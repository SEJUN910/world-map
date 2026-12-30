import { GuideIndex, indexMetadata } from "@/components/guide-index";

export const dynamic = "force-dynamic";

export function generateMetadata() { return indexMetadata(true); }
export default function Page() { return <GuideIndex church={true} />; }
