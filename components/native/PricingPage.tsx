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
import PaidPlanCard from "@/components/native/PaidPlanCard";

const PERIOD: Record<Tier["period"], string> = { none: "forever", month: "a month", year: "a month", once: "once" };
const BY_TITLE: Record<string, Tier> = Object.fromEntries(TIERS.filter((t) => t.period === "none" || t.period === "once").map((t) => [t.name, t]));
const family = (id: string) => ({
  monthly: TIERS.find((t) => t.id === id),
  annual: TIERS.find((t) => t.id === `${id}-annual`),
});

function PlanCard({ item, tier }: { item: Item; tier: Tier }) {
  const size = tier.swaps
    ? tier.period === "once"
      ? `${tier.swaps} cloud swaps`
      : `${tier.swaps} cloud swaps a month`
    : "Unlimited on-device swaps";
  const per = tier.swaps ? `$${(tier.price / tier.swaps).toFixed(2)} a swap` : "—";
  return (
    <article className="acw-tier" data-shipsite-tier={tier.id}>
      <h3>{item.title}</h3>
      <p className="acw-tier-price">
        <span className="acw-tier-amount">{usd(tier.price)}</span>
        <span> / {PERIOD[tier.period]}</span>
      </p>
      <ul className="acw-options" aria-label={`${item.title} size`}>
        <li>
          <p className="acw-option acw-option-on" data-shipsite-plan-option data-product={tier.id}>
            <span className="acw-option-name">{tier.period === "once" ? "Pack" : "Free"}</span>
            <span className="acw-option-size">{size}</span>
            <span className="acw-option-price">{usd(tier.price)}{tier.period === "once" ? " once" : ""}</span>
            <span className="acw-option-per">{per}</span>
          </p>
        </li>
      </ul>
      <p className="acw-tier-body">{md(item.body)}</p>
      {tier.period === "none" ? (
        <Link className="acw-button" href="/#tool">Use the free tool</Link>
      ) : (
        <a className="acw-button" href={`/api/pay/checkout?plan=${tier.id}`} data-shipsite-checkout data-product={tier.id}>
          Get {item.title} — {usd(tier.price)} once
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
    ["Cloud results", "None", "20 a month", "60 a month", "5, never expire"],
    ["Account needed", "No", "Google sign-in", "Google sign-in", "Google sign-in"],
    ["Renews", "Never", "Monthly or yearly", "Monthly or yearly", "Never"],
  ];
  return (
    <SiteShell config={config} strings={s}>
      <Container className="acw-page-head">
        <h1>{content.h1}</h1>
        <p>{md(content.heroText)}</p>
      </Container>
      <Section id="plans" title={plans?.title ?? "Plans"} lead={md(plans?.body ?? "")} className="acw-plans">
        <p className="acw-note">
          Buying once: <a href="/api/pay/checkout?plan=pack" data-shipsite-checkout data-product="pack">Get Credit pack — $3.99 once</a> for 5 cloud results that never expire. Running every month: Pro at $7 a month, or $70 a year (a $14 saving) with the yearly plan.
        </p>
        <div className="acw-tiers">
          {(plans?.items ?? []).map((it) => {
            const tier = BY_TITLE[it.title];
            const fam = it.title === "Pro" ? family("pro") : it.title === "Studio" ? family("studio") : null;
            if (fam?.monthly && fam.annual) {
              return (
                <PaidPlanCard
                  key={it.title}
                  title={it.title}
                  body={md(it.body)}
                  monthly={fam.monthly}
                  annual={fam.annual}
                  flag={it.title === "Pro" ? s.pricingRecommended : undefined}
                />
              );
            }
            return tier ? <PlanCard key={it.title} item={it} tier={tier} /> : null;
          })}
        </div>
        <p className="acw-note">
          Already have a paid plan? <a href="/api/pay/portal" data-shipsite-billing-portal>Manage or cancel it</a> — you sign in first, then the billing portal opens.
        </p>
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
      <figure className="acw-billing-figure">
        <figcaption>Billing at a glance</figcaption>
        <ol className="acw-billing-steps">
          <li>
            <strong>Day 1</strong>
            <span>$2 first month, then $7 a month — or $70 a year</span>
          </li>
          <li>
            <strong>Every month after</strong>
            <span>The plan renews itself; credits reset to your monthly allowance</span>
          </li>
          <li>
            <strong>Any time</strong>
            <span>Cancel from your account; the plan runs to the end of the period</span>
          </li>
          <li>
            <strong>Credits</strong>
            <span>The $3.99 pack never expires and never renews</span>
          </li>
        </ol>
      </figure>
      <BackToTool s={s} />
    </SiteShell>
  );
}
