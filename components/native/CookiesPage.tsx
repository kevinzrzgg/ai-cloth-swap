import Link from "next/link";
import { Container, Section, Closing } from "@/components/Layout";
import { SiteShell } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import { md } from "@/components/site/copy";
import { DataTable, paras } from "@/components/site/primitives";

/** What the live site sets, as the policy's first section states it. */
const ROWS = [
  ["Advertising or tracking cookies", "None"],
  ["Analytics cookies", "None: counts are aggregate, with no identifier"],
  ["Sign-in cookie", "Only on a paid account, after you sign in with Google"],
  ["Checkout cookies", "Only on the payment provider's own pages"],
  ["Consent banner", "Not needed while no non-essential cookie is set"],
];

export default function CookiesPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const s = uiStringsFor(config.language);
  const sections = content.sections ?? [];
  return (
    <SiteShell config={config} strings={s}>
      <Container className="acw-page-head">
        <h1>{content.h1}</h1>
        <p>{md(content.heroText)}</p>
      </Container>
      <article>
      {sections.map((sec, i) => (
        <Section key={sec.id} id={sec.id} title={sec.title} band={i === 1}>
          {paras(sec.body)}
          {i === 0 ? <DataTable caption="What this site sets" columns={["Kind", "Set on this site"]} rows={ROWS} /> : null}
        </Section>
      ))}
      </article>
      <Closing id="back-to-tool" title={s.legalBackTitle} line={s.legalBackLine}
        action={<Link className="acw-button acw-button-lg" href="/#tool">{s.legalBackAction}</Link>} />
    </SiteShell>
  );
}
