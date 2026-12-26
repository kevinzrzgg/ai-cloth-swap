import Link from "next/link";
import { Container, Section } from "@/components/Layout";
import { SiteShell } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import { TIERS, perResult, usd, type Tier } from "@/lib/pricing-tiers";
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
/* The paid options as one drawn comparison: cheapest result first. */
const PAID = [...TIERS].filter((t) => t.perMonth > 0).sort((a, b) => perResult(a) - perResult(b));
const MAX_PER = PAID.length ? perResult(PAID[PAID.length - 1]) : 1;
const ladderLabel = (t: Tier) => (t.period === "once" ? t.name : `${t.name} · ${t.period === "year" ? "yearly" : "monthly"}`);

function PlanCard({ item, tier }: { item: Item; tier: Tier }) {
  return (
    <article className="acw-tier" data-shipsite-tier={tier.id}>
      <h3>{item.title}</h3>
      <p className="acw-tier-price">
        <span className="acw-tier-amount">{usd(tier.price)}</span>
        <span> / {PERIOD[tier.period]}</span>
      </p>
      <ul className="acw-plan-options">
        <li
          className="acw-plan-option acw-plan-option-on"
          data-shipsite-plan-option
          data-product={tier.id}
        >
          <span className="acw-plan-option-name">{tier.period === "once" ? "One-time" : "Free"}</span>
          <span className="acw-plan-option-price">{usd(tier.price)}</span>
          <span className="acw-plan-option-size">{tier.perMonth ? tier.points[0] : "No cloud swaps — runs on your device"}</span>
          <span className="acw-plan-option-per">{tier.perMonth ? `$${perResult(tier).toFixed(2)} a swap` : "—"}</span>
        </li>
      </ul>
      {tier.period === "none" ? (
        <Link className="acw-button" href="/#tool">Use the free tool</Link>
      ) : (
        <a className="acw-button" href={`/api/pay/checkout?plan=${tier.id}`} data-shipsite-checkout data-product={tier.id}>
          Get {item.title} once
        </a>
      )}
      <p className="acw-tier-body">{md(item.body)}</p>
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
  const updatedAt = config.routes.find((r) => r.path === "/pricing/")?.lastModified;
  const updated = updatedAt
    ? new Intl.DateTimeFormat("en-US", { year: "numeric", month: "long", day: "numeric" }).format(new Date(`${updatedAt}T00:00:00`))
    : null;
  return (
    <SiteShell config={config} strings={s}>
      <Container className="acw-page-head acw-pricing-head">
        <h1>{content.h1}</h1>
        {updated ? <p className="acw-updated">{s.legalUpdated}: {updated}</p> : null}
      </Container>
      {/* The pricing-page convention: the cards (every price) on the first screen,
          the prose that explains them below. */}
      <Container>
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
      </Container>
      <Section id="plans" title={plans?.title ?? "Plans"} lead={md(plans?.body ?? "")} className="acw-plans">
        <p className="acw-note">{md(content.heroText)}</p>
        <p className="acw-note">
          Buying once: <a href="/api/pay/checkout?plan=pack" data-shipsite-checkout data-product="pack">Get Credit pack once</a> — one payment for 5 cloud results that never expire. Running every month: <a href="/api/pay/checkout?plan=pro" data-shipsite-checkout data-product="pro">Get Pro</a>, or the yearly plan that saves two months.
        </p>
        <figure className="acw-price-ladder">
          <figcaption>What one cloud swap costs on each paid option</figcaption>
          <div className="acw-ladder">
            {PAID.map((t) => (
              <div className="acw-ladder-row" key={t.id}>
                <span className="acw-ladder-label">{ladderLabel(t)}</span>
                <span className="acw-ladder-track">
                  <span className="acw-ladder-bar" style={{ width: `${Math.round((perResult(t) / MAX_PER) * 100)}%` }} />
                </span>
                <span className="acw-ladder-value">${perResult(t).toFixed(2)} a swap</span>
              </div>
            ))}
          </div>
        </figure>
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
      <BackToTool s={s} />
    </SiteShell>
  );
}
