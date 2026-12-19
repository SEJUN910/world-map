import { ExplorerPage, explorerMetadata, type ExplorerParams } from "@/lib/explorer-page";
export const dynamic = "force-dynamic";
export async function generateMetadata({ searchParams }: { searchParams: Promise<ExplorerParams> }) { return explorerMetadata("ph", await searchParams); }
export default async function Philippines({ searchParams }: { searchParams: Promise<ExplorerParams> }) { return <ExplorerPage country="ph" params={await searchParams} />; }
