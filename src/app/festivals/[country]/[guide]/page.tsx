import { ReadingGuide, readingMetadata } from "@/components/reading-guide";

export const dynamic = "force-dynamic";
type Props = { params: Promise<{ country: string; guide: string }> };
async function pathFor({ params }: Props) {
  const { country, guide } = await params;
  return "/festivals/" + country + "/" + guide;
}
export async function generateMetadata(props: Props) {
  return readingMetadata(await pathFor(props));
}
export default async function FestivalGuide(props: Props) {
  return <ReadingGuide path={await pathFor(props)} />;
}
