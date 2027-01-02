import PolicyDocument from "./PolicyDocument";
import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";

/** The terms of service, as a readable document in the site's chrome. */
export default function TermsPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  return <PolicyDocument content={content} config={config} />;
}
