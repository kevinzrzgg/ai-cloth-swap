"use client";

import { useState } from "react";
import { usd, type Tier } from "@/lib/pricing-tiers";

/**
 * A plan card that sells in two periods (the owner's image 2): the card carries
 * its own Monthly / Annual switch, and the price line follows it. The savings
 * line is computed from the two prices, so the copy can never drift from them.
 * Both periods' price and checkout link stay in the card's HTML (the switch
 * only hides the other one), so either tier can be bought from the page.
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
        {monthly.intro ? (
          <>
            <p className="acw-tier-price">
              <span className="acw-tier-amount">{usd(monthly.intro.price)}</span>
              <span className="acw-tier-was">{usd(monthly.price)}</span>
            </p>
            <p className="acw-tier-intro">First month, then {usd(monthly.price)} a month.</p>
          </>
        ) : (
          <p className="acw-tier-price">
            <span className="acw-tier-amount">{usd(monthly.price)}</span>
            <span> / a month</span>
          </p>
        )}
        <a
          className="acw-button"
          href={`/api/pay/checkout?plan=${monthly.id}`}
          data-shipsite-checkout
          data-product={monthly.id}
        >
          Get {title} — {monthly.intro ? `${usd(monthly.intro.price)} first month, then ${usd(monthly.price)} a month` : `${usd(monthly.price)} a month`}
        </a>
      </div>
      <div className="acw-tier-period" data-shipsite-period="annual" hidden={!annualOn}>
        <p className="acw-tier-price">
          <span className="acw-tier-amount">{usd(annual.price)}</span>
          <span> / a year</span>
        </p>
        <p className="acw-tier-intro">Billed {usd(annual.price)} once a year — save {save}% versus monthly.</p>
        <a
          className="acw-button"
          href={`/api/pay/checkout?plan=${annual.id}`}
          data-shipsite-checkout
          data-product={annual.id}
        >
          Get {title} — {usd(annual.price)} a year
        </a>
      </div>
      <p className="acw-tier-body">{body}</p>
    </article>
  );
}
