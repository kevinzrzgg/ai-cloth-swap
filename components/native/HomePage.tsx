import Link from "next/link";
import { uiStringsFor } from "@/lib/ui-strings";
import { HeroTool, Section, Points, Closing } from "@/components/Layout";
import { SiteShell } from "@/components/site/SiteChrome";
import type { SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import ClothSwapTool from "@/components/site/ClothSwapTool";
import { md, firstSentence } from "@/components/site/copy";
import { TIERS, usd } from "@/lib/pricing-tiers";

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

/* Landing points for the long reading stretches: the how-it-works chain drawn
   in code from the same four steps the text states, and the planned photo-tips
   picture from the asset plan beside the tips it illustrates. */
function FlowFigure() {
  return (
    <figure className="acw-flow-figure">
      <ol>
        <li>Person photo</li>
        <li>Garment photo</li>
        <li>Fitted on your device</li>
        <li>Compare &amp; download</li>
      </ol>
    </figure>
  );
}

function TipsFigure() {
  return (
    <figure className="acw-photo-figure">
      <picture>
        <source type="image/avif" srcSet="/images/derived/photo-tips-standing-light.w480.avif" />
        <source type="image/webp" srcSet="/images/derived/photo-tips-standing-light.w480.webp" />
        <img
          src="/images/photo-tips-standing-light.png"
          width={867}
          height={1300}
          alt="A full-length standing photo, taken from the front in even light"
          loading="lazy"
          decoding="async"
        />
      </picture>
      <figcaption>A standing front view in even light — the kind of photo that fits best.</figcaption>
    </figure>
  );
}

/* Landing tables for the long reading stretches: the use cases and the plans'
   cloud allowances as scannable tables built from the same facts the text
   states and the pricing contract sets. */
function UsesTable({ items, s }: { items: Item[]; s: ReturnType<typeof uiStringsFor> }) {
  return (
    <div className="ss-scroll">
      <table className="data-table">
        <thead>
          <tr><th scope="col">{s.homeUseColYou}</th><th scope="col">{s.homeUseColSwap}</th></tr>
        </thead>
        <tbody>
          {items.map((it) => (
            <tr key={it.title}><th scope="row">{it.title}</th><td>{md(it.body)}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
  );
}

function CloudPlanTable({ s }: { s: ReturnType<typeof uiStringsFor> }) {
  const rows = [
    { name: TIERS[0].name, cloud: s.homeFreeRow, price: "—" },
    ...TIERS.filter((t) => t.id !== "free" && t.period !== "year").map((t) => ({
      name: t.name,
      cloud: (t.period === "once" ? s.homeSwapsOnce : s.homeSwapsAmonth).replace("{count}", String(t.perMonth)),
      price: `${usd(t.price)} ${t.period === "once" ? s.homePeriodOnce : s.homePeriodMonth}`,
    })),
  ];
  return (
    <div className="ss-scroll">
      <table className="data-table">
        <thead>
          <tr><th scope="col">{s.homeTierColPlan}</th><th scope="col">{s.homeTierColCloud}</th><th scope="col">{s.homeTierColPrice}</th></tr>
        </thead>
        <tbody>
          {rows.map((r) => (
            <tr key={r.name}><th scope="row">{r.name}</th><td>{r.cloud}</td><td>{r.price}</td></tr>
          ))}
        </tbody>
      </table>
    </div>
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
      <a className="acw-button" href="/api/pay/checkout?plan=pro" data-shipsite-checkout="true" data-product="pro" data-shipsite-cta data-shipsite-moment="page" data-shipsite-offer="pro-intro">{s.homeProCta}</a>
      <p className="acw-note">{s.homeProNote}</p>
      <p className="acw-price">{s.homePackLine}</p>
      <a className="acw-quiet" href="/api/pay/checkout?plan=pack" data-shipsite-checkout="true" data-product="pack" data-shipsite-cta data-shipsite-moment="page">{s.homePackCompare}</a>
    </div>
  ) : undefined;
  void last;
  /* Multi-paragraph bodies from the approved copy: the first paragraph is the
     section lead, the rest render as their own paragraphs below it. */
  const paras = sec.body.split(/\n\n+/);
  return (
    <Section id={sec.id} title={sec.title} lead={md(paras[0])} band={BAND.has(sec.id)} aside={aside}>
      {paras.slice(1).map((p, i) => <p key={i}>{md(p)}</p>)}
      {sec.id === "uses" && sec.items?.length ? <UsesTable items={sec.items} s={s} /> : points.length ? <Points items={points} ordered={Boolean(sec.steps)} /> : null}
      {sec.id === "cloud-plan" ? <CloudPlanTable s={s} /> : null}
      {sec.id === "how-it-works" ? <FlowFigure /> : null}
      {sec.id === "photo-tips" ? <TipsFigure /> : null}
    </Section>
  );
}

export default function HomePage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const s = uiStringsFor(config.language);
  const sections: Sec[] = content.sections ?? [];
  const faq: FAQ[] = content.faq ?? [];
  const last = sections.length ? sections[sections.length - 1].id : "";
  const updatedAt = config.routes.find((r) => r.path === "/")?.lastModified;
  const updated = updatedAt
    ? new Intl.DateTimeFormat("en-US", { year: "numeric", month: "long", day: "numeric" }).format(new Date(`${updatedAt}T00:00:00`))
    : null;
  return (
    <SiteShell config={config} strings={s}>
      <HeroTool id="tool" className="acw-hero ss-band" title={content.h1} lead={firstSentence(content.heroText)}>
        <ClothSwapTool strings={s} pricingHref="/pricing/" />
      </HeroTool>
      {sections.map((sec) => (
        <div className="acw-section-wrap" key={sec.id}>
          {sec.id === last && faq.length ? <Faq items={faq} title={s.homeFaqTitle} /> : null}
          <BodySection sec={sec} last={last} s={s} />
        </div>
      ))}
      {updated ? <p className="acw-updated">{s.legalUpdated}: {updated}</p> : null}
    </SiteShell>
  );
}
