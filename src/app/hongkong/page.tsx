import { ExplorerPage, explorerMetadata, type ExplorerParams } from "@/lib/explorer-page";
export const dynamic = "force-dynamic";
export async function generateMetadata({ searchParams }: { searchParams: Promise<ExplorerParams> }) { return explorerMetadata("hk", await searchParams); }
export default async function HongKong({ searchParams }: { searchParams: Promise<ExplorerParams> }) { return <ExplorerPage country="hk" params={await searchParams} />; }
