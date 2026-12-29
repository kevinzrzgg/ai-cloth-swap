/** The plans this site sells, as the approved pricing contract states them
 * (.shipsite/plan/pricing.md): Pro $6 a month with 270 cloud swaps a month,
 * Pro annual $60 billed yearly, and a $2.99 credit pack of 65 swaps. One plain
 * price per tier — the contract omits the intro offer because the free
 * on-device lane is the trial. One source for the pricing page. */
export type Tier = {
  id: string;
  name: string;
  price: number;
  period: "none" | "month" | "year" | "once";
  benefit: string;
  points: string[];
  /** Cloud swaps the tier gives per month (the pack: in total; Free: 0, it stays on the device). */
  perMonth: number;
};

/** What one cloud swap costs on a tier: its price spread over the swaps it buys. */
export function perResult(tier: Tier): number {
  if (!tier.perMonth) return 0;
  const months = tier.period === "year" ? 12 : 1;
  return tier.price / (tier.perMonth * months);
}

export const TIERS: Tier[] = [
  {
    id: "pro",
    name: "Pro",
    price: 6,
    period: "month",
    perMonth: 270,
    benefit: "A stronger cloud model renders the swap",
    points: [
      "270 cloud swaps a month",
      "Results from the cloud instead of waiting on your device",
      "Sign in with Google to use the plan",
      "Cancel any time from your account",
    ],
  },
  {
    id: "pro-annual",
    name: "Pro annual",
    price: 60,
    period: "year",
    perMonth: 270,
    benefit: "The same plan, twelve months at once",
    points: [
      "270 cloud swaps every month",
      "About $5.00 a month, billed once a year",
      "Sign in with Google to use the plan",
      "Cancel any time from your account",
    ],
  },
  {
    id: "pack",
    name: "Credit pack",
    price: 2.99,
    period: "once",
    perMonth: 65,
    benefit: "Cloud swaps without a subscription",
    points: [
      "65 cloud swaps, to use whenever you like",
      "The same stronger cloud model",
      "Sign in with Google to use the credits",
      "Pay once: nothing renews",
    ],
  },
];

/** USD as the page prints it: whole dollars without cents. */
export function usd(amount: number): string {
  return `$${Number.isInteger(amount) ? amount : amount.toFixed(2)}`;
}
