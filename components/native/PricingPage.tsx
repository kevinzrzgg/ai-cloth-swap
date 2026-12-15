import { Container, Section } from "@/components/Layout";
import { SiteShell } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import { md } from "@/components/site/copy";
import { Faq, DataTable, BackToTool } from "@/components/site/primitives";
import WeekResults from "@/components/site/WeekResults";
import PlanCard, { type PlanState } from "@/components/site/PlanCard";

/** The contract's highlighted tier: Pro, the entry offer's own card. */
const RECOMMENDED = "pro";

/** Each card's billing states, from the pricing contract: the headline price is what the buyer pays today. */
const CARDS: Record<string, PlanState[]> = {
  free: [
    { period: "none", amount: "$0", per: "forever", cta: "Use the free tool", href: "/#tool" },
  ],
  pro: [
    { period: "month", amount: "$2", per: "first month", was: "$7", note: "then $7 a month", cta: "Get Pro — $2 first month", plan: "pro", offer: "pro-intro", save: "Save $5 on your first month." },
    { period: "year", amount: "$5.83", per: "a month", note: "billed $70 a year", cta: "Get Pro — $70 a year", plan: "pro-annual", offer: "pro-annual", save: "Save $14 a year compared to monthly." },
  ],
  studio: [
    { period: "month", amount: "$19", per: "a month", cta: "Get Studio — $19 a month", plan: "studio", offer: "studio", save: "No difference compared to monthly." },
    { period: "year", amount: "$15.83", per: "a month", note: "billed $190 a year", cta: "Get Studio — $190 a year", plan: "studio-annual", offer: "studio-annual", save: "Save $38 a year compared to monthly." },
  ],
  pack: [
    { period: "once", amount: "$3.99", per: "once", cta: "Buy the credit pack — $3.99", plan: "pack", offer: "pack", save: "Pay once: nothing renews." },
  ],
};

const CARD_ID: Record<string, string> = { Free: "free", Pro: "pro", Studio: "studio", "Credit pack": "pack" };

export default function PricingPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const s = uiStringsFor(config.language);
  const sections = content.sections ?? [];
  const plans = sections.find((x) => x.id === "plans");
  const comparison = sections.find((x) => x.table);
  const table = comparison?.table as { caption?: string; columns?: string[]; rows?: { cells: string[] }[] } | undefined;
  const rest = sections.filter((x) => x !== plans && x !== comparison);
  return (
    <SiteShell config={config} strings={s}>
      <Container className="acw-page-head">
        <h1>{content.h1}</h1>
        <p>{md(content.heroText)}</p>
      </Container>
      <Section id="plans" title={plans?.title ?? "Plans"} lead={md(plans?.body ?? "")} className="acw-plans">
        <div className="acw-tiers">
          {(plans?.items ?? []).map((it) => {
            const id = CARD_ID[it.title];
            const states = id ? CARDS[id] : undefined;
            return id && states ? (
              <PlanCard
                key={it.title}
                title={it.title}
                tierId={id}
                lead={id === RECOMMENDED}
                flag={s.pricingRecommended}
                body={md(it.body)}
                states={states}
                words={{ monthly: "Monthly", annual: "Annual", billingLabel: "Billing period" }}
              />
            ) : null;
          })}
        </div>
        <p className="acw-trust">Checkout is run by Waffo with your Google sign-in; every price above is what checkout charges, and you can cancel from your account.</p>
        <WeekResults />
      </Section>
      {table?.rows?.length ? (
        <Section id="comparison" title={comparison?.title ?? "Comparison"} lead={md(comparison?.body ?? "")} band>
          <DataTable caption={table.caption ?? "Plan differences"} columns={table.columns ?? []} rows={(table.rows ?? []).map((r) => r.cells)} />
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
