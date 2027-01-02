import { permanentRedirect } from "next/navigation";
import { getLocale } from "@/lib/i18n/server";
import { localizedPath } from "@/lib/seo";

// Former map darts was retired from all navigation. Keep bookmarks and old
// search links useful by forwarding to the simpler, current discovery tools.
export default async function DartPage(){
  permanentRedirect(localizedPath("/play",await getLocale()));
}
