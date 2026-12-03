import { ExplorerPage, explorerMetadata, type ExplorerParams } from "@/lib/explorer-page";
import { decodeRouteSegment } from "@/lib/events";
import { regionPath } from "@/lib/seo";
// 시·군·구 page, e.g. /regions/서울특별시/종로구 (.omc/plans/district-pages.md).
export const dynamic = "force-dynamic";
type Props = { params: Promise<{ region: string; district: string }>; searchParams: Promise<ExplorerParams> };
async function options({ params, searchParams }: Props) {
  const { region: rawRegion, district: rawDistrict } = await params;
  const region = decodeRouteSegment(rawRegion), district = decodeRouteSegment(rawDistrict);
  return { params: { ...await searchParams, region, district, event: undefined }, path: regionPath(region, district) };
}
export async function generateMetadata(props: Props) { const value = await options(props); return explorerMetadata("kr", value.params, value.path, true); }
export default async function DistrictPage(props: Props) { const value = await options(props); return <ExplorerPage country="kr" params={value.params} routePath={value.path} districtRoute />; }
