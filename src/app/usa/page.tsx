import { ExplorerPage, explorerMetadata, type ExplorerParams } from "@/lib/explorer-page";
export const dynamic = "force-dynamic";
export async function generateMetadata({ searchParams }: { searchParams: Promise<ExplorerParams> }) { return explorerMetadata("us", await searchParams); }
export default async function UnitedStates({ searchParams }: { searchParams: Promise<ExplorerParams> }) { return <ExplorerPage country="us" params={await searchParams} />; }
