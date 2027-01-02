/** The plans this site sells, as the owner's pricing contract states them
 * (.shipsite/plan/pricing.md, the owner's five decisions): Pro $9 a
 * month with 270 cloud swaps and a $3.99 first month for first-time buyers,
 * Pro annual $70 billed yearly, Studio $29 a month with 450 cloud swaps
 * (yearly $290), and a $2.99 credit pack of 65 swaps. One source for the
 * pricing page; Studio's price was set by the owner's delegation. */
export type Tier = {
  id: string;
  name: string;
  price: number;
  period: "none" | "month" | "year" | "once";
  benefit: string;
  points: string[];
  /** Cloud swaps the tier gives per month (the pack: in total; Free: 0, it stays on the device). */
  perMonth: number;
  /** The intro offer the owner set for Pro: a discounted first period, for a
   * customer's first purchase only (backend/pay.mjs gates the coupon). */
  intro?: { price: number; note: string };
};

/** What one cloud swap costs on a tier: its price spread over the swaps it buys. */
export function perResult(tier: Tier): number {
  if (!tier.perMonth) return 0;
  const months = tier.period === "year" ? 12 : 1;
  return tier.price / (tier.perMonth * months);
}

export const TIERS: Tier[] = [
  {
    id: "free",
    name: "Free",
    price: 0,
    period: "none",
    perMonth: 0,
    benefit: "The full tool, running on your own device",
    points: [
      "Unlimited in-browser swaps on your device",
      "Photos never leave your browser",
      "No account and no sign-up",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: 9,
    period: "month",
    perMonth: 270,
    intro: { price: 3.99, note: "First month, then $9 a month" },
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
    price: 70,
    period: "year",
    perMonth: 270,
    benefit: "The same plan, twelve months at once",
    points: [
      "270 cloud swaps every month",
      "About $5.83 a month, billed once a year",
      "Sign in with Google to use the plan",
      "Cancel any time from your account",
    ],
  },
  {
    id: "studio",
    name: "Studio",
    price: 29,
    period: "month",
    perMonth: 450,
    benefit: "More cloud swaps, priority in the queue, results that stay longer",
    points: [
      "450 cloud swaps a month",
      "Your swaps jump the queue and run first",
      "Results kept for 30 days instead of 7",
      "Commercial use licence for your results",
      "Sign in with Google to use the plan",
    ],
  },
  {
    id: "studio-annual",
    name: "Studio annual",
    price: 290,
    period: "year",
    perMonth: 450,
    benefit: "Studio, twelve months at once",
    points: [
      "450 cloud swaps every month",
      "About $24.17 a month, billed once a year",
      "Results kept for 30 days instead of 7",
      "Sign in with Google to use the plan",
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
