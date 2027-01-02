import Link from "next/link";
import { uiStringsFor } from "@/lib/ui-strings";
import { Container, HeroTool, Section, Points, Closing } from "@/components/Layout";
import { SiteShell } from "@/components/site/SiteChrome";
import type { SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import ClothSwapTool from "@/components/site/ClothSwapTool";
import { md } from "@/components/site/copy";
import { TIERS, usd } from "@/lib/pricing-tiers";

type Item = { title: string; body: string };
type Sec = { id: string; title: string; body: string; items?: Item[]; steps?: Item[] };
type FAQ = { question: string; answer: string };

const BAND = new Set(["privacy-note"]);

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

/* The planned photo-tips picture from the asset plan, beside the tips it
   illustrates. */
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
      <figcaption>A standing, full-length photo — the pose that fits best.</figcaption>
    </figure>
  );
}

/* Landing table for the long reading stretch: the plans' cloud allowances as a
   scannable table built from the same facts the text states and the pricing
   contract sets. */
function CloudPlanTable({ s }: { s: ReturnType<typeof uiStringsFor> }) {
  const rows = [
    { name: s.homeFreeName, cloud: s.homeFreeRow, price: "—" },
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
  if (sec.id === "start") {
    return (
      <Closing id={sec.id} title={sec.title} line={md(sec.body)} action={<Link className="acw-button acw-button-lg" href="#tool">{s.homeClosing}</Link>} />
    );
  }
  const points = (sec.steps ?? sec.items ?? []).map((it) => ({ title: it.title, text: md(it.body) }));
  /* The paid call to action leads with the entry offer — the Credit pack, the
     contract's lowest-friction paid way in ($2.99 once, no subscription) — with
     Pro beside it as the comparison. */
  const aside = sec.id === "free-vs-cloud" ? (
    <div className="acw-aside-card">
      <a className="acw-button" href="/api/pay/checkout?plan=pack" data-shipsite-checkout="true" data-product="pack" data-shipsite-offer="pack" data-shipsite-cta data-shipsite-moment="page">{s.homePackCta}</a>
      <p className="acw-note">{s.homePackNote}</p>
      <p className="acw-price">{s.homeProCompare}</p>
      <a className="acw-quiet" href="/api/pay/checkout?plan=pro" data-shipsite-checkout="true" data-product="pro" data-shipsite-offer="pro" data-shipsite-cta data-shipsite-moment="page">{s.homeProCta}</a>
    </div>
  ) : undefined;
  void last;
  /* Multi-paragraph bodies from the approved copy: the first paragraph is the
     section lead, the rest render as their own paragraphs below it. */
  const paras = sec.body.split(/\n\n+/);
  return (
    <Section id={sec.id} title={sec.title} lead={md(paras[0])} band={BAND.has(sec.id)} aside={aside}>
      {paras.slice(1).map((p, i) => <p key={i}>{md(p)}</p>)}
      {points.length ? <Points items={points} ordered={Boolean(sec.steps)} /> : null}
      {sec.id === "free-vs-cloud" ? <CloudPlanTable s={s} /> : null}
      {sec.id === "good-photo" ? <TipsFigure /> : null}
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
      <HeroTool id="tool" className="acw-hero ss-band" title={content.h1} intro={md(content.heroText)}>
        <ClothSwapTool strings={s} pricingHref="/pricing/" />
      </HeroTool>
      {sections.map((sec) => (
        <div className="acw-section-wrap" key={sec.id}>
          {sec.id === last && faq.length ? <Faq items={faq} title={s.homeFaqTitle} /> : null}
          <BodySection sec={sec} last={last} s={s} />
        </div>
      ))}
      {updated ? <Container><p className="acw-updated">{s.legalUpdated}: {updated}</p></Container> : null}
    </SiteShell>
  );
}
