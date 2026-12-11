import Link from "next/link";
import { uiStringsFor } from "@/lib/ui-strings";
import { HeroTool, Section, Points, Closing } from "@/components/Layout";
import { SiteShell } from "@/components/site/SiteChrome";
import type { SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import ClothSwapTool from "@/components/site/ClothSwapTool";
import { md, firstSentence } from "@/components/site/copy";

type Item = { title: string; body: string };
type Sec = { id: string; title: string; body: string; items?: Item[]; steps?: Item[] };
type FAQ = { question: string; answer: string };

const BAND = new Set(["how-it-works", "limitations", "start-swapping"]);

function Faq({ items, title }: { items: FAQ[]; title: string }) {
  return (
    <Section id="faq" title={title} className="acw-faq">
      {items.map((f) => (
        <details key={f.question}>
          <summary>{f.question}</summary>
          <p>{md(f.answer)}</p>
        </details>
      ))}
    </Section>
  );
}

function BodySection({ sec, last, s }: { sec: Sec; last: string; s: ReturnType<typeof uiStringsFor> }) {
  if (sec.id === "start-swapping") {
    return (
      <Closing id={sec.id} title={sec.title} line={md(sec.body)} action={<Link className="acw-button acw-button-lg" href="#tool">{s.homeSwapNow}</Link>} />
    );
  }
  const points = (sec.steps ?? sec.items ?? []).map((it) => ({ title: it.title, text: md(it.body) }));
  const aside = sec.id === "cloud-plan" ? (
    <div className="acw-aside-card">
      <p className="acw-price">{s.homeProLine}</p>
      <Link className="acw-button acw-button-quiet" href="/pricing/">{s.homeSeePlans}</Link>
    </div>
  ) : undefined;
  void last;
  return (
    <Section id={sec.id} title={sec.title} lead={md(sec.body)} band={BAND.has(sec.id)} aside={aside}>
      {points.length ? <Points items={points} ordered={Boolean(sec.steps)} /> : null}
    </Section>
  );
}

export default function HomePage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const s = uiStringsFor(config.language);
  const sections: Sec[] = content.sections ?? [];
  const faq: FAQ[] = content.faq ?? [];
  const last = sections.length ? sections[sections.length - 1].id : "";
  return (
    <SiteShell config={config} strings={s}>
      <HeroTool id="tool" className="acw-hero" title={content.h1} lead={firstSentence(content.heroText)}>
        <ClothSwapTool strings={s} pricingHref="/pricing/" />
      </HeroTool>
      {sections.map((sec) => (
        <div className="acw-section-wrap" key={sec.id}>
          {sec.id === last && faq.length ? <Faq items={faq} title={s.homeFaqTitle} /> : null}
          <BodySection sec={sec} last={last} s={s} />
        </div>
      ))}
    </SiteShell>
  );
}
