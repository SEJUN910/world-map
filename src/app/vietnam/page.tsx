import { ExplorerPage, explorerMetadata, type ExplorerParams } from "@/lib/explorer-page";
export const dynamic = "force-dynamic";
export async function generateMetadata({ searchParams }: { searchParams: Promise<ExplorerParams> }) { return explorerMetadata("vn", await searchParams); }
export default async function Vietnam({ searchParams }: { searchParams: Promise<ExplorerParams> }) { return <ExplorerPage country="vn" params={await searchParams} />; }
