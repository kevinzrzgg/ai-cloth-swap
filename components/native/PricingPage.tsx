import Link from "next/link";
import { Container, Section } from "@/components/Layout";
import { SiteShell } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { TIERS, usd, type Tier } from "@/lib/pricing-tiers";
import type { SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import { md } from "@/components/site/copy";
import { Faq, DataTable, BackToTool, type Item } from "@/components/site/primitives";
import WeekResults from "@/components/site/WeekResults";

const PERIOD: Record<Tier["period"], string> = { none: "forever", month: "a month", year: "a month", once: "once" };
const RECOMMENDED = "pro-annual";
const BY_TITLE: Record<string, Tier> = Object.fromEntries(TIERS.map((t) => [t.name === "Credit pack" ? "Credit pack" : t.id === "pro-annual" ? "Pro (yearly)" : t.name, t]));

function PlanCard({ item, tier, recommended }: { item: Item; tier: Tier; recommended: string }) {
  const price = tier.period === "year" ? `$${(tier.price / 12).toFixed(2)}` : usd(tier.price);
  const lead = tier.id === RECOMMENDED;
  return (
    <article className={`acw-tier${lead ? " acw-tier-lead" : ""}`} data-shipsite-tier={tier.id}>
      {lead ? <p className="acw-tier-flag">{recommended}</p> : null}
      <h3>{item.title}</h3>
      <p className="acw-tier-price">
        <span className="acw-tier-amount">{price}</span>
        <span> / {PERIOD[tier.period]}</span>
      </p>
      <p className="acw-tier-body">{md(item.body)}</p>
      {tier.id === "free" ? (
        <Link className="acw-button" href="/#tool">Use the free tool</Link>
      ) : (
        // The paid CTA leads with the price the buyer pays (owner, conversion step 4), and buys exactly this tier.
        <a className="acw-button" href={`/api/pay/checkout?plan=${tier.id}`} data-shipsite-checkout data-product={tier.id} rel="nofollow">
          {tier.period === "once" ? `Get ${item.title} — ${usd(tier.price)} once` : `Get ${item.title} — ${usd(tier.price)} ${tier.period === "year" ? "a year" : "a month"}`}
        </a>
      )}
    </article>
  );
}

export default function PricingPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const s = uiStringsFor(config.language);
  const sections = content.sections ?? [];
  const plans = sections.find((x) => x.id === "plans");
  const comparison = sections.find((x) => x.table);
  const table = comparison?.table as { caption?: string; columns?: string[]; rows?: { cells: string[] }[] } | undefined;
  const rest = sections.filter((x) => x !== plans && x !== comparison);
  const columns = table?.columns ?? [];
  const rows = [
    ...(table?.rows ?? []).map((r) => r.cells),
    ["Cloud results", "None", "20 a month", "20 a month", "5, never expire"],
    ["Account needed", "No", "Google sign-in", "Google sign-in", "Google sign-in"],
    ["Renews", "Never", "Every month", "Every year", "Never"],
  ];
  return (
    <SiteShell config={config} strings={s}>
      <Container className="acw-page-head">
        <h1>{content.h1}</h1>
        <p>{md(content.heroText)}</p>
      </Container>
      <Section id="plans" title={plans?.title ?? "Plans"} lead={md(plans?.body ?? "")} className="acw-plans">
        <div className="acw-tiers">
          {(plans?.items ?? []).map((it) => {
            const tier = BY_TITLE[it.title];
            return tier ? <PlanCard key={it.title} item={it} tier={tier} recommended={s.pricingRecommended} /> : null;
          })}
        </div>
        <WeekResults />
      </Section>
      {table?.rows?.length ? (
        <Section id="comparison" title={comparison?.title ?? "Comparison"} lead={md(comparison?.body ?? "")} band>
          <DataTable caption={table.caption ?? "Plan differences"} columns={columns} rows={rows} />
        </Section>
      ) : null}
      {rest.map((sec) => (
        <Section key={sec.id} id={sec.id} title={sec.title} lead={md(sec.body)}>
          {sec.items?.length ? <ul className="acw-list">{sec.items.map((it) => <li key={it.title}><strong>{it.title}.</strong> {md(it.body)}</li>)}</ul> : null}
        </Section>
      ))}
      <Faq items={content.faq ?? []} title="Billing questions" />
      <BackToTool s={s} />
    </SiteShell>
  );
}
