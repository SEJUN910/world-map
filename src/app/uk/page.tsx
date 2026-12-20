import { ExplorerPage, explorerMetadata, type ExplorerParams } from "@/lib/explorer-page";
export const dynamic = "force-dynamic";
export async function generateMetadata({ searchParams }: { searchParams: Promise<ExplorerParams> }) { return explorerMetadata("gb", await searchParams); }
export default async function UnitedKingdom({ searchParams }: { searchParams: Promise<ExplorerParams> }) { return <ExplorerPage country="gb" params={await searchParams} />; }
