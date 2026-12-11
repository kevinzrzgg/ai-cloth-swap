import Link from "next/link";
import { Container, Section, Closing } from "@/components/Layout";
import { SiteShell } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import { md } from "@/components/site/copy";
import ContactForm from "@/components/site/ContactForm";

export default function ContactPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const s = uiStringsFor(config.language);
  const sections = content.sections ?? [];
  const write = sections.find((x) => x.id === "what-to-write") ?? sections[0];
  const cannot = sections.find((x) => x.id === "cannot-help") ?? sections[1];
  return (
    <SiteShell config={config} strings={s}>
      <Container className="acw-page-head">
        <h1>{content.h1}</h1>
        <p>{md(content.heroText)}</p>
      </Container>
      <Container>
        <div className="acw-contact-grid">
          <article className="acw-contact-form">
            <ContactForm language={config.language} />
          </article>
          <div className="acw-contact-side">
            {write ? (
              <Section id={write.id} title={write.title} lead={md(write.body)}>
                <dl className="acw-dl">
                  {(write.items ?? []).map((it) => (
                    <div key={it.title}><dt>{it.title}</dt><dd>{md(it.body)}</dd></div>
                  ))}
                </dl>
              </Section>
            ) : null}
            {cannot ? (
              <Section id={cannot.id} title={cannot.title} lead={md(cannot.body)} band>
                <ul className="acw-list">
                  {(cannot.items ?? []).map((it) => <li key={it.title}><strong>{it.title}.</strong> {md(it.body)}</li>)}
                </ul>
              </Section>
            ) : null}
          </div>
        </div>
      </Container>
      <Closing id="back-to-tool" title={s.legalBackTitle} line={s.legalBackLine}
        action={<Link className="acw-button acw-button-lg" href="/#tool">{s.legalBackAction}</Link>} />
    </SiteShell>
  );
}
