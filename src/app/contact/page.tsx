import { infoMetadata, SiteInformation } from "@/components/site-information";

export const dynamic = "force-dynamic";
export const generateMetadata = () => infoMetadata("contact");
export default function Page() { return <SiteInformation page="contact" />; }
