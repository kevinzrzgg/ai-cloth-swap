"use client";

import { useState } from "react";
import { usd, type Tier } from "@/lib/pricing-tiers";

/**
 * A plan card that sells in two periods (the owner's image 2): the card carries
 * its own Monthly / Annual switch, and the price line follows it. The savings
 * line is computed from the two prices, so the copy can never drift from them.
 */
export default function PaidPlanCard({
  title,
  body,
  monthly,
  annual,
  flag,
  note,
}: {
  title: string;
  body: React.ReactNode;
  monthly: Tier;
  annual: Tier;
  flag?: string;
  note?: string;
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
      {monthly.intro && !annualOn ? (
        <>
          <p className="acw-tier-price">
            <span className="acw-tier-amount">{usd(monthly.intro.price)}</span>
            <span className="acw-tier-was">{usd(monthly.price)}</span>
          </p>
          <p className="acw-tier-intro">First month, then {usd(monthly.price)} a month.</p>
        </>
      ) : (
        <p className="acw-tier-price">
          <span className="acw-tier-amount">{usd(tier.price)}</span>
          <span> / {tier.period === "year" ? "a year" : "a month"}</span>
        </p>
      )}
      {annualOn ? (
        <p className="acw-tier-intro">
          Billed {usd(annual.price)} once a year — save {save}% versus monthly.
        </p>
      ) : null}
      <p className="acw-tier-body">{body}</p>
      {note ? <p className="acw-tier-note">{note}</p> : null}
    </article>
  );
}
