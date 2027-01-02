import { Container } from "@/components/Layout";
import { SiteShell } from "@/components/site/SiteChrome";
import { DocSection, Seam } from "./PolicyDocument";
import { paras } from "@/components/site/primitives";
import { md } from "@/components/site/copy";
import ContactForm from "@/components/site/ContactForm";
import { uiStringsFor } from "@/lib/ui-strings";
import type { PageContent, PageSection } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";

/** The contact page: the form and what to write beside it, then what the site can and cannot help with. */
export default function ContactPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const s = uiStringsFor(config.language);
  const sections = content.sections ?? [];
  const messages = sections.find((sec) => sec.id === "messages") ?? sections[0];
  const scope = sections.find((sec) => sec.id === "scope") ?? sections[1];
  return (
    <SiteShell config={config} strings={s}>
      <Container className="acw-page-head">
        <h1>{content.h1}</h1>
        {content.heroText ? paras(content.heroText) : null}
        <Seam />
      </Container>
      <Container>
        <div className="acw-contact-grid">
          <div className="acw-contact-form">
            <ContactForm language={config.language} />
          </div>
          {messages ? <DocSection section={messages} className="acw-contact-side" /> : null}
        </div>
        {scope ? (
          <div className="acw-contact-scope">
            <DocSection section={scope} />
          </div>
        ) : null}
      </Container>
    </SiteShell>
  );
}
