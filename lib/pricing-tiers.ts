/** The plans this site sells, as the pricing contract states them (pricing.md tiers). One source for the pricing page. */
export type Tier = {
  id: string;
  name: string;
  price: number;
  period: "none" | "month" | "year" | "once";
  benefit: string;
  points: string[];
  /** Cloud results the tier gives per month (the pack: in total; Free: 0, it stays on the device). */
  perMonth: number;
  /** A first-period offer, shown on the pricing page and mirrored by /api/pay/plan. */
  intro?: { price: number; note: string };
};

/** What one cloud result costs on a tier: its price spread over the results it buys. */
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
    benefit: "See a garment on your own photo without an account",
    points: [
      "The whole tool, on your own device",
      "No sign-in, no payment, no daily count",
      "Your photos never leave your browser",
      "Before-and-after view and PNG download",
    ],
  },
  {
    id: "pro",
    name: "Pro",
    price: 7,
    period: "month",
    perMonth: 20,
    intro: { price: 2, note: "First month $2 for first-time customers, then $7 a month." },
    benefit: "Sharper results when a free picture is too soft",
    points: [
      "20 cloud swaps a month",
      "A stronger cloud model renders the swap",
      "Sign in with Google to use the plan",
      "Cancel any time from your account",
    ],
  },
  {
    id: "pro-annual",
    name: "Pro",
    price: 70,
    period: "year",
    perMonth: 20,
    benefit: "The same Pro plan, ten months' price for a year",
    points: [
      "20 cloud swaps every month",
      "A stronger cloud model renders the swap",
      "Sign in with Google to use the plan",
      "Cancel any time from your account",
    ],
  },
  {
    id: "studio",
    name: "Studio",
    price: 19,
    period: "month",
    perMonth: 60,
    benefit: "The most cloud swaps a month, for a studio or shop",
    points: [
      "60 cloud swaps a month",
      "A stronger cloud model renders the swap",
      "Sign in with Google to use the plan",
      "Cancel any time from your account",
    ],
  },
  {
    id: "studio-annual",
    name: "Studio",
    price: 190,
    period: "year",
    perMonth: 60,
    benefit: "The same Studio plan, ten months' price for a year",
    points: [
      "60 cloud swaps every month",
      "A stronger cloud model renders the swap",
      "Sign in with Google to use the plan",
      "Cancel any time from your account",
    ],
  },
  {
    id: "pack",
    name: "Credit pack",
    price: 3.99,
    period: "once",
    perMonth: 5,
    benefit: "A few cloud swaps without a subscription",
    points: [
      "5 cloud swaps, to use whenever you like",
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
