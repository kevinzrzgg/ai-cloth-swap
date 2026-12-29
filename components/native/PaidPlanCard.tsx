"use client";

import { useState } from "react";
import { perResult, usd, type Tier } from "@/lib/pricing-tiers";

/**
 * A plan card that sells in two periods (the owner's image 2): the card carries
 * its own Monthly / Annual switch, and the price line follows it. The savings
 * line is computed from the two prices, so the copy can never drift from them.
 * Both periods' price and checkout link stay in the card's HTML (the switch
 * only hides the other one), so either tier can be bought from the page.
 * Order on the card: price first (what the buyer pays today), then the two
 * size rows as the comparison, then the plan's own paragraph.
 */
export default function PaidPlanCard({
  title,
  body,
  monthly,
  annual,
  flag,
}: {
  title: string;
  body: React.ReactNode;
  monthly: Tier;
  annual: Tier;
  flag?: string;
}) {
  const [annualOn, setAnnualOn] = useState(false);
  const tier = annualOn ? annual : monthly;
  const save = Math.round((1 - annual.price / (monthly.price * 12)) * 100);
  return (
    <article className={`acw-tier${flag ? " acw-tier-lead" : ""}`} data-shipsite-tier={tier.id}>
      {flag ? <p className="acw-tier-flag">{flag}</p> : null}
      <h3>{title}</h3>
      <div className="acw-billing" role="group" aria-label={`${title} billing period`}>
        <button type="button" className={annualOn ? "" : "acw-billing-on"} aria-pressed={!annualOn} onClick={() => setAnnualOn(false)}>
          Monthly
        </button>
        <button type="button" className={annualOn ? "acw-billing-on" : ""} aria-pressed={annualOn} onClick={() => setAnnualOn(true)}>
          Annual
        </button>
      </div>
      <div className="acw-tier-period" data-shipsite-period="monthly" hidden={annualOn}>
        <p className="acw-tier-price">
          {monthly.intro ? (
            <>
              <span className="acw-tier-amount">{usd(monthly.intro.price)}</span>
              <span className="acw-tier-was">{usd(monthly.price)}</span>
            </>
          ) : (
            <>
              <span className="acw-tier-amount">{usd(monthly.price)}</span>
              <span> / a month</span>
            </>
          )}
        </p>
        {monthly.intro ? (
          <p className="acw-tier-intro">{monthly.intro.note}</p>
        ) : null}
        <a
          className="acw-button"
          href={`/api/pay/checkout?plan=${monthly.id}`}
          data-shipsite-checkout
          data-product={monthly.id}
          data-shipsite-cta
          data-shipsite-moment="page"
          data-shipsite-offer={monthly.intro ? "pro-intro" : undefined}
        >
          Get {title}
        </a>
      </div>
      <div className="acw-tier-period" data-shipsite-period="annual" hidden={!annualOn}>
        <p className="acw-tier-price">
          <span className="acw-tier-amount">{usd(Math.round((annual.price / 12) * 100) / 100)}</span>
          <span> / a month</span>
        </p>
        <p className="acw-tier-intro">Billed {usd(annual.price)} once a year — save {save}% versus monthly.</p>
        <a
          className="acw-button"
          href={`/api/pay/checkout?plan=${annual.id}`}
          data-shipsite-checkout
          data-product={annual.id}
          data-shipsite-cta
          data-shipsite-moment="page"
        >
          Get {title}
        </a>
      </div>
      <ul className="acw-plan-options" aria-label={`${title} plan sizes`}>
        {[monthly, annual].map((t) => (
          <li
            key={t.id}
            className={t.id === tier.id ? "acw-plan-option acw-plan-option-on" : "acw-plan-option"}
            data-shipsite-plan-option
            data-product={t.id}
          >
            <span className="acw-plan-option-name">{t.period === "year" ? "Annual" : "Monthly"}</span>
            <span className="acw-plan-option-price">{usd(t.price)}</span>
            <span className="acw-plan-option-size">{t.points[0]}</span>
            <span className="acw-plan-option-per">${perResult(t).toFixed(2)} a swap</span>
          </li>
        ))}
      </ul>
      <p className="acw-tier-body">{body}</p>
    </article>
  );
}
