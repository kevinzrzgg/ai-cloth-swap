import PolicyDocument from "./PolicyDocument";
import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";

const MONTHS = ["January", "February", "March", "April", "May", "June", "July", "August", "September", "October", "November", "December"];

/** The cookie policy: the site's readable document, with the policy's own last-updated date. */
export default function CookiesPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const raw = (content.schema as { dateModified?: string } | undefined)?.dateModified ?? "";
  const [y, m, d] = raw.split("-").map(Number);
  const updated = y && m && d ? `${d} ${MONTHS[m - 1]} ${y}` : undefined;
  return <PolicyDocument content={content} config={config} updated={updated} />;
}
