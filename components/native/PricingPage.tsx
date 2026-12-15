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
const NOT_ON_SALE = "Not on sale yet.";
const BY_TITLE: Record<string, Tier> = Object.fromEntries(TIERS.filter((t) => t.period === "none" || t.period === "once").map((t) => [t.name, t]));
const family = (id: string) => ({
  monthly: TIERS.find((t) => t.id === id),
  annual: TIERS.find((t) => t.id === `${id}-annual`),
});

function PlanCard({ item, tier, salesOpen }: { item: Item; tier: Tier; salesOpen: boolean }) {
  return (
    <article className="acw-tier" data-shipsite-tier={tier.id}>
      <h3>{item.title}</h3>
      <p className="acw-tier-price">
        <span className="acw-tier-amount">{usd(tier.price)}</span>
        <span> / {PERIOD[tier.period]}</span>
      </p>
      <p className="acw-tier-body">{md(item.body)}</p>
      {tier.period === "none" ? (
        <Link className="acw-button" href="/#tool">Use the free tool</Link>
      ) : salesOpen ? (
        <a
          className="acw-button"
          href={`/api/pay/checkout?plan=${tier.id}`}
          data-shipsite-checkout
          data-product={tier.id}
        >
          {tier.period === "once"
            ? `Get ${tier.name} — ${usd(tier.price)} once`
            : `Buy ${tier.name} — ${usd(tier.price)} ${tier.period === "year" ? "a year" : "a month"}`}
        </a>
      ) : (
        <p className="acw-tier-note">{NOT_ON_SALE}</p>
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
                  note={NOT_ON_SALE}
                  salesOpen={config.publicSalesAllowed === true}
                />
              );
            }
            return tier ? <PlanCard key={it.title} item={it} tier={tier} salesOpen={config.publicSalesAllowed === true} /> : null;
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
