/** The plans this site sells, as the pricing contract states them (pricing.md tiers).
 * One source for the pricing page and the tool's offer cards.
 * price is what the buyer pays today: the intro price when the tier has one, else the recurring price. */
export type Tier = {
  id: string;
  name: string;
  price: number;
  regularPrice?: number;
  period: "none" | "month" | "year" | "once";
  benefit: string;
  points: string[];
  intro?: { price: number; badge: string; after: string; terms: string };
  annualAsMonth?: number;
  saves?: number;
};

export const TIERS: Tier[] = [
  {
    id: "free",
    name: "Free",
    price: 0,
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
    price: 2,
    regularPrice: 7,
    period: "month",
    benefit: "Sharper, photographic results when a browser fit is too soft",
    points: [
      "20 cloud swaps a month",
      "A stronger cloud model renders the swap",
      "Sign in with Google to use the plan",
      "Cancel any time from your account",
    ],
    intro: {
      price: 2,
      badge: "First month",
      after: "then $7 a month",
      terms: "$2 for your first month, then $7 billed every month. The $2 month is for a first subscription; cancel any time from your account.",
    },
  },
  {
    id: "pro-annual",
    name: "Pro",
    price: 70,
    period: "year",
    benefit: "The same Pro plan, ten months' price for a year",
    points: [
      "20 cloud swaps every month",
      "A stronger cloud model renders the swap",
      "Sign in with Google to use the plan",
      "Cancel any time from your account",
    ],
    annualAsMonth: 5.83,
    saves: 14,
  },
  {
    id: "studio",
    name: "Studio",
    price: 19,
    period: "month",
    benefit: "80 cloud swaps a month for sellers and creators who swap every week",
    points: [
      "80 cloud swaps a month",
      "The same stronger cloud model as Pro",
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
    benefit: "The same Studio plan, four months' price for a year",
    points: [
      "80 cloud swaps every month",
      "The same stronger cloud model as Pro",
      "A stronger cloud model renders the swap",
      "Sign in with Google to use the plan",
      "Cancel any time from your account",
    ],
    annualAsMonth: 15.83,
    saves: 38,
  },
  {
    id: "pack",
    name: "Credit pack",
    price: 3.99,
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

/** The contract's entry offer: the lowest-friction paid way in, used by every paywall card.
 * The id is the kit's own form (tier id + "-intro"); the button and terms words are the ui-strings' paywall keys. */
export const ENTRY_OFFER = { id: "pro-intro", tierId: "pro", price: 2, regularPrice: 7, period: "month" as const };
