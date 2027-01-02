import PolicyDocument from "./PolicyDocument";
import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";

/** The privacy policy, as a readable document in the site's chrome. */
export default function PrivacyPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  return <PolicyDocument content={content} config={config} />;
}
