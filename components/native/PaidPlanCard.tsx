"use client";

import { useState } from "react";
import { usd, type Tier } from "@/lib/pricing-tiers";

/**
 * A plan card that sells in two periods as rows: each row carries its size,
 * price and price per swap (data-shipsite-plan-option data-product="<tier id>"),
 * and the column keeps ONE buy button, which always buys the selected row.
 * The savings line is computed from the two prices, so the copy can never
 * drift from them.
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
  const rows = [
    {
      tier: monthly,
      label: "Monthly",
      size: `${monthly.swaps} swaps a month`,
      price: `${usd(monthly.price)} a month`,
      per: `$${(monthly.price / monthly.swaps).toFixed(2)} a swap`,
    },
    {
      tier: annual,
      label: "Annual",
      size: `${annual.swaps} swaps every month`,
      price: `${usd(annual.price)} a year`,
      per: `$${(annual.price / (annual.swaps * 12)).toFixed(2)} a swap`,
    },
  ];
  const buy = annualOn
    ? `Get ${title} — ${usd(annual.price)} a year`
    : monthly.intro
      ? `Get ${title} — ${usd(monthly.intro.price)} first month, then ${usd(monthly.price)} a month`
      : `Get ${title} — ${usd(monthly.price)} a month`;
  return (
    <article className={`acw-tier${flag ? " acw-tier-lead" : ""}`} data-shipsite-tier={tier.id}>
      {flag ? <p className="acw-tier-flag">{flag}</p> : null}
      <h3>{title}</h3>
      {annualOn ? (
        <p className="acw-tier-price">
          <span className="acw-tier-amount">{usd(annual.price)}</span>
          <span> / a year</span>
        </p>
      ) : monthly.intro ? (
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
      {annualOn ? <p className="acw-tier-intro">Billed {usd(annual.price)} once a year — save {save}% versus monthly.</p> : null}
      <ul className="acw-options" aria-label={`${title} billing period`}>
        {rows.map((r) => (
          <li key={r.tier.id}>
            <button
              type="button"
              className={`acw-option${annualOn === (r.label === "Annual") ? " acw-option-on" : ""}`}
              data-shipsite-plan-option
              data-product={r.tier.id}
              aria-pressed={annualOn === (r.label === "Annual")}
              onClick={() => setAnnualOn(r.label === "Annual")}
            >
              <span className="acw-option-name">{r.label}</span>
              <span className="acw-option-size">{r.size}</span>
              <span className="acw-option-price">{r.price}</span>
              <span className="acw-option-per">{r.per}</span>
            </button>
          </li>
        ))}
      </ul>
      <a className="acw-button" href={`/api/pay/checkout?plan=${tier.id}`} data-shipsite-checkout data-product={tier.id}>
        {buy}
      </a>
      <p className="acw-tier-body">{body}</p>
    </article>
  );
}
