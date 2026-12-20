import { ExplorerPage, explorerMetadata, type ExplorerParams } from "@/lib/explorer-page";
export const dynamic = "force-dynamic";
export async function generateMetadata({ searchParams }: { searchParams: Promise<ExplorerParams> }) { return explorerMetadata("sg", await searchParams); }
export default async function Singapore({ searchParams }: { searchParams: Promise<ExplorerParams> }) { return <ExplorerPage country="sg" params={await searchParams} />; }
