import { ExplorerPage, explorerMetadata, type ExplorerParams } from "@/lib/explorer-page";
export const dynamic = "force-dynamic";
export async function generateMetadata({ searchParams }: { searchParams: Promise<ExplorerParams> }) { return explorerMetadata("jp", await searchParams); }
export default async function Japan({ searchParams }: { searchParams: Promise<ExplorerParams> }) { return <ExplorerPage country="jp" params={await searchParams} />; }
