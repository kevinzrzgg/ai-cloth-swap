/** The plans this site sells, as the pricing contract states them (pricing.md tiers). One source for the pricing page. */
export type Tier = {
  id: string;
  name: string;
  price: number;
  period: "none" | "month" | "year" | "once";
  benefit: string;
  points: string[];
  /** A first-period offer, shown on the pricing page and mirrored by /api/pay/plan. */
  intro?: { price: number; note: string };
  /** Cloud swaps the tier grants: a monthly tier grants this every month, the pack once, free is unlimited on-device. */
  swaps: number;
};

export const TIERS: Tier[] = [
  {
    id: "free",
    name: "Free",
    price: 0,
    swaps: 0,
    period: "none",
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
    swaps: 20,
    period: "month",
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
    swaps: 20,
    period: "year",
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
    swaps: 60,
    period: "month",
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
    swaps: 60,
    period: "year",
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
    swaps: 5,
    period: "once",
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
