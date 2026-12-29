import Link from "next/link";
import { Container, Section, Points, Closing } from "@/components/Layout";
import { SiteShell } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import { md } from "@/components/site/copy";

const BAND = new Set(["accounts-and-payment"]);

export default function PrivacyPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const s = uiStringsFor(config.language);
  const sections = content.sections ?? [];
  return (
    <SiteShell config={config} strings={s}>
      <Container className="acw-page-head">
        <h1>{content.h1}</h1>
        <p>{md(content.heroText)}</p>
      </Container>
      <article>
      {sections.map((sec) => (
        <Section key={sec.id} id={sec.id} title={sec.title} lead={md(sec.body)} band={BAND.has(sec.id)}>
          {sec.items?.length ? <Points items={sec.items.map((it) => ({ title: it.title, text: md(it.body) }))} /> : null}
        </Section>
      ))}
      </article>
      <Closing id="back-to-tool" title={s.legalBackTitle} line={s.legalBackLine}
        action={<Link className="acw-button acw-button-lg" href="/#tool">{s.legalBackAction}</Link>} />
    </SiteShell>
  );
}
