import { ExplorerPage, explorerMetadata, type ExplorerParams } from "@/lib/explorer-page";
export const dynamic = "force-dynamic";
export async function generateMetadata({ searchParams }: { searchParams: Promise<ExplorerParams> }) { return explorerMetadata("th", await searchParams); }
export default async function Thailand({ searchParams }: { searchParams: Promise<ExplorerParams> }) { return <ExplorerPage country="th" params={await searchParams} />; }
