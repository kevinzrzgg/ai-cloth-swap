import Link from "next/link";
import { Container, Section, Closing } from "@/components/Layout";
import { SiteShell } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import { md } from "@/components/site/copy";
import { paras } from "@/components/site/primitives";

export default function TermsPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const s = uiStringsFor(config.language);
  const sections = content.sections ?? [];
  return (
    <SiteShell config={config} strings={s}>
      <Container className="acw-page-head">
        <h1>{content.h1}</h1>
        <p>{md(content.heroText)}</p>
      </Container>
      <Container className="acw-legal-body"><article>
        {sections.map((sec) => (
          <section key={sec.id} id={sec.id} className="acw-clause">
            <h2>{sec.title}</h2>
            {paras(sec.body)}
            {sec.items?.length ? (
              <dl className="acw-dl">
                {sec.items.map((it) => <div key={it.title}><dt>{it.title}</dt><dd>{md(it.body)}</dd></div>)}
              </dl>
            ) : null}
          </section>
        ))}
      </article></Container>
      <Closing id="back-to-tool" title={s.legalBackTitle} line={s.legalBackLine}
        action={<Link className="acw-button acw-button-lg" href="/#tool">{s.legalBackAction}</Link>} />
    </SiteShell>
  );
}
