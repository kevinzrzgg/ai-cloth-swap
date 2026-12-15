"use client";

import Link from "next/link";
import { useState, type ReactNode } from "react";

/** One card's display in one billing state, computed on the page from the pricing contract. */
export type PlanState = {
  period: "month" | "year" | "once" | "none";
  amount: string;
  per: string;
  was?: string;
  note?: string;
  save?: string;
  cta: string;
  href?: string;
  plan?: string;
  offer?: string;
};

type Props = {
  title: string;
  tierId: string;
  lead?: boolean;
  flag: string;
  body: ReactNode;
  states: PlanState[];
  words: { monthly: string; annual: string; billingLabel: string };
};

/** A pricing card: name, billing switch, today's price, call to action, saving line.
 * Both billing states stay in the page's HTML; the switch only shows one of them. */
export default function PlanCard({ title, tierId, lead, flag, body, states, words }: Props) {
  const [active, setActive] = useState(states[0]?.period ?? "none");
  const billing = states.length > 1;
  return (
    <article className={`acw-tier${lead ? " acw-tier-lead" : ""}`} data-shipsite-tier={tierId}>
      {lead ? <p className="acw-tier-flag">{flag}</p> : null}
      <h3>{title}</h3>
      {billing ? (
        <div className="acw-billing" role="group" aria-label={`${words.billingLabel} — ${title}`}>
          <button type="button" aria-pressed={active === states[0].period} onClick={() => setActive(states[0].period)}>
            {words.monthly}
          </button>
          <button type="button" aria-pressed={active === states[1].period} onClick={() => setActive(states[1].period)}>
            {words.annual}
          </button>
        </div>
      ) : null}
      {states.map((st) => (
        <div key={st.period} className="acw-tier-state" hidden={billing ? active !== st.period : false}>
          <p className="acw-tier-price">
            <span className="acw-tier-amount">{st.amount}</span>
            {st.was ? <s className="acw-tier-was">{st.was}</s> : null}
            <span className="acw-tier-per"> / {st.per}</span>
          </p>
          {st.note ? <p className="acw-tier-note">{st.note}</p> : null}
          {st.href ? (
            <Link className="acw-button" href={st.href}>{st.cta}</Link>
          ) : st.plan ? (
            <a
              className={`acw-button${lead ? " acw-solid" : ""}`}
              href={`/api/pay/checkout?plan=${st.plan}`}
              data-shipsite-checkout
              data-product={st.plan}
              data-shipsite-cta
              data-shipsite-moment="page"
              data-shipsite-offer={st.offer}
            >{st.cta}</a>
          ) : null}
          {st.save ? <p className="acw-tier-save">{st.save}</p> : null}
        </div>
      ))}
      <p className="acw-tier-body">{body}</p>
    </article>
  );
}
