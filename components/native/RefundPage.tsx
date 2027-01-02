import PolicyDocument from "./PolicyDocument";
import type { PageContent } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";

/**
 * The refund policy, as a readable document. The windows and conditions are
 * the pricing contract's own numbers, stated in the approved copy.
 */
export default function RefundPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  return <PolicyDocument content={content} config={config} />;
}
