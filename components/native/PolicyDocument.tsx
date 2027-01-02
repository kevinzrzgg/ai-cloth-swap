import type { ReactNode } from "react";
import { Container } from "@/components/Layout";
import { SiteShell } from "@/components/site/SiteChrome";
import { paras } from "@/components/site/primitives";
import { md } from "@/components/site/copy";
import { uiStringsFor } from "@/lib/ui-strings";
import type { SiteConfig } from "@/lib/site-config";
import type { PageContent, PageSection } from "@/lib/content";

/** The seam: the site's stitch mark, one quiet line under a document's title. */
export function Seam() {
  return (
    <svg className="acw-doc-seam" viewBox="0 0 128 12" aria-hidden="true" focusable="false">
      <path d="M3 8.5 17 4.5 31 8.5 45 4.5 59 8.5 73 4.5 87 8.5 101 4.5 115 8.5 125 6" />
    </svg>
  );
}

/** One clause of the document: title, prose, and its item list when the copy carries one. */
export function DocSection({ section, className }: { section: PageSection; className?: string }) {
  return (
    <section id={section.id} aria-labelledby={`${section.id}-h`} className={"acw-doc-section" + (className ? ` ${className}` : "")}>
      <h2 id={`${section.id}-h`}>{section.title}</h2>
      <div className="acw-doc-prose">{paras(section.body)}</div>
      {section.items?.length ? (
        <dl className="acw-dl">
          {section.items.map((it) => (
            <div key={it.title}><dt>{it.title}</dt><dd>{paras(it.body)}</dd></div>
          ))}
        </dl>
      ) : null}
    </section>
  );
}

type Props = {
  content: PageContent;
  config: SiteConfig;
  /** The date a dated table was last checked, shown once under the title. */
  updated?: string;
  /** Anything a page adds inside the reading column after its sections. */
  after?: ReactNode;
};

/** A legal document in the site's chrome: title, date, prose clauses, and an on-this-page rail beside them. */
export default function PolicyDocument({ content, config, updated, after }: Props) {
  const s = uiStringsFor(config.language);
  const sections = content.sections ?? [];
  return (
    <SiteShell config={config} strings={s}>
      <Container className="acw-page-head">
        <h1>{content.h1}</h1>
        {content.heroText ? paras(content.heroText) : null}
        {updated ? <p className="acw-doc-updated">{s.docUpdated.replace("{date}", updated)}</p> : null}
        <Seam />
      </Container>
      <Container>
        <div className="acw-doc-grid">
          <article className="acw-doc-body">
            {sections.map((sec) => <DocSection key={sec.id} section={sec} />)}
            {after}
          </article>
          <nav className="acw-doc-toc" aria-label={s.docToc}>
            <ul>
              {sections.map((sec) => (
                <li key={sec.id}><a href={`#${sec.id}`}>{sec.title}</a></li>
              ))}
            </ul>
          </nav>
        </div>
      </Container>
    </SiteShell>
  );
}
