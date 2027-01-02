import PolicyDocument from "./PolicyDocument";
import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";

/** The acceptable use policy, as a readable document in the site's chrome. */
export default function AcceptableUsePage({ content, config }: { content: PageContent; config: SiteConfig }) {
  return <PolicyDocument content={content} config={config} />;
}
