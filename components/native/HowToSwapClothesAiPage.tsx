import Link from "next/link";
import { uiStringsFor } from "@/lib/ui-strings";
import { Section, Points, Closing } from "@/components/Layout";
import { SiteShell } from "@/components/site/SiteChrome";
import type { SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import { md } from "@/components/site/copy";

type Item = { title: string; body: string };
type Sec = { id: string; title: string; body: string; items?: Item[]; steps?: Item[] };

/* The one step-by-step block gets the band; the photo-advice sections read as
   plain prose columns beside the page index. */
const BAND = new Set(["use-the-tool"]);

export default function HowToSwapClothesAiPage({
  content,
  config,
}: {
  content: PageContent;
  config: SiteConfig;
}) {
  const s = uiStringsFor(config.language);
  const sections: Sec[] = content.sections ?? [];
  return (
    <SiteShell config={config} strings={s}>
      <Section id="intro" title={content.h1} lead={md(content.heroText)} level={1}>
        <p className="acw-guide-start">
          <Link className="acw-button acw-button-lg" href="/#tool">
            {content.ctas?.find((c) => c.primary)?.label ?? "Open the tool"}
          </Link>
        </p>
      </Section>
      <Section id="common-questions" title={s.howFaqTitle}>
        <dl className="acw-faq">
          <div>
            <dt>{s.howFaqFilesQ}</dt>
            <dd>{s.howFaqFilesA}</dd>
          </div>
          <div>
            <dt>{s.howFaqNextQ}</dt>
            <dd>{s.howFaqNextA}</dd>
          </div>
          <div>
            <dt>{s.howFaqBadQ}</dt>
            <dd>
              {s.howFaqBadA}{" "}
              <Link href="/#tool">{s.howFaqTool}</Link>
            </dd>
          </div>
        </dl>
      </Section>
      {sections.map((sec) => {
        const points = (sec.steps ?? sec.items ?? []).map((it) => ({
          title: it.title,
          text: md(it.body),
        }));
        return (
          <Section
            key={sec.id}
            id={sec.id}
            title={sec.title}
            lead={md(sec.body)}
            band={BAND.has(sec.id)}
          >
            {points.length ? <Points items={points} ordered={Boolean(sec.steps)} /> : null}
          </Section>
        );
      })}
      <Closing id="back-to-tool" title={s.legalBackTitle} line={s.legalBackLine}
        action={<Link className="acw-button acw-button-lg" href="/#tool">{s.legalBackAction}</Link>} />
    </SiteShell>
  );
}
