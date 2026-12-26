// The words the site's own code writes, in every language the site serves.
//
// Page copy lives in content/*.json. Everything else a visitor reads comes
// from here: a tool's labels, buttons, placeholders, progress and result
// states, error messages and their fixes, aria-labels, the header's and the
// footer's own words. A component never writes a sentence inline.
//
// How a page uses it: the page (a server component) knows its language
// (the resolved locale's code, or siteConfig.language) and passes
// `uiStringsFor(language)` to its "use client" tool as a prop; the tool
// renders `t.someKey`. This module imports nothing, so a client component
// that does import it ships only these strings, never lib/site-config.json.
// A new language is then a data change: add its entry below and its pages
// under /{code}/, and no component changes.
//
// The site's to write and extend: the starter ships it empty.

/** Every string the site's code uses, in the primary language. */
const primary = {
  // The swap tool
  toolDropPerson: "Drop a photo here",
  toolDropGarment: "Drop the garment here",
  toolChoose: "Choose file",
  toolRemove: "Remove",
  toolPrimaryWaiting: "Add both pictures",
  toolPrimaryReady: "Fit garment",
  toolPrimaryAgain: "Fit again",
  toolOptionsLabel: "More options",
  toolScaleLabel: "Garment size",
  toolAlphaLabel: "Blend strength",
  toolPercent: "{value}%",
  toolWorkingTitle: "Fitting the garment…",
  toolWorkingStageFind: "Finding the clothing area",
  toolWorkingStageFit: "Placing the garment",
  toolWorkingStageBlend: "Blending the edges",
  toolWorkingTime: "About {seconds} seconds left",
  toolWorkingCancel: "Cancel",
  toolResultIdle: "The result appears here, beside your original.",
  toolResultWorking: "Your picture stays in place while the garment is fitted.",
  toolTagOriginal: "Original",
  toolTagResult: "Result",
  toolSeamLabel: "Comparison position",
  toolResultNote: "Face, body shape and background are unchanged.",
  toolDownload: "Download result",
  toolErrPersonType: "Choose an image file for your photo.",
  toolErrGarmentType: "Choose an image file for the garment.",
  toolErrTooLarge: "This picture is over {limit}. Use a smaller file.",
  toolErrUnreadable: "This picture could not be opened. Try another JPEG, PNG or WebP.",
  toolErrRun: "The garment could not be fitted. Try a clearer, front-on photo and try again.",
  toolErrCancelled: "Cancelled. Your pictures are still here.",
  toolSharper: "Sharper version on Pro",
  toolWaitTitle: "Skip the wait — the cloud renders it in seconds",
  toolWaitButton: "Get the Credit pack — $3.99 once",
  toolWaitTerms: "5 cloud swaps, one payment — nothing renews.",
  toolProCompare: "Or Pro — $2 for your first month, then $7 a month",
  toolZoomIn: "Zoom in",
  toolZoomOut: "Zoom out",
  toolColourLabel: "Try the garment in another colour",
  toolColourOriginal: "Original colour",
  toolColourShift: "Colour shifted {degrees} degrees",
  homeFaqTitle: "Questions",
  homeSwapNow: "Add both pictures",
  homePackCta: "Get the Credit pack — $3.99 once",
  homePackNote: "5 cloud swaps, one payment — they never expire.",
  homeProLine: "Pro — $7 a month · save $14 with the yearly plan",
  homeSeePlans: "Choose Pro",
  homeTierColPlan: "Plan",
  homeTierColCloud: "Cloud swaps",
  homeTierColPrice: "Price",
  homeSwapsAmonth: "{count} cloud swaps a month",
  homeSwapsOnce: "{count} cloud swaps, to use whenever you like",
  homeFreeRow: "Everything runs on your own device — no cloud results",
  homePeriodMonth: "a month",
  homePeriodYear: "a year",
  homePeriodOnce: "once",
  homeUseColYou: "You want to…",
  homeUseColSwap: "What the swap gives you",
  toolPersonTitle: "Your photo",
  toolPersonHint: "One person, standing. JPEG, PNG or WebP, up to 15 MB.",
  toolGarmentTitle: "The garment",
  toolGarmentHint: "A top, jacket or dress. JPEG, PNG or WebP, up to 15 MB.",
  toolFileReady: "{name} is ready.",
  toolFormats: "JPEG, PNG or WebP, up to 15 MB.",
  toolBothReady: "Both pictures are in. Next step: Fit garment.",
  toolFilledNote: "This photo is in. Use Remove to choose a different one.",
  howFaqTitle: "Common questions",
  howFaqFilesQ: "Which files work?",
  howFaqFilesA: "JPEG, PNG or WebP, up to 15 MB each, for the person photo and the garment photo.",
  howFaqNextQ: "What do I do after choosing the files?",
  howFaqNextA: "When both pictures are in, tap Fit garment.",
  howFaqBadQ: "What if the result looks wrong?",
  howFaqBadA: "Try a front-on standing photo of one person, with the garment shown clearly.",
  howFaqTool: "Open the tool",
  toolLabel: "Cloth swap tool",
  // The chrome
  chromeMenu: "Menu",
  chromeTry: "Try the tool",
  chromeSkip: "Skip to content",
  chromeMadeWith: "Made with ShipSite",
  footerPitch: "Try clothes on your own photo. Free, in your browser, no sign up.",
  toolErrNoArea: "No clothing area was found on the person. Use one standing person, face to the camera.",
  toolThumbPerson: "Your photo",
  toolThumbGarment: "The garment",
  toolOriginalAlt: "Original photo",
  toolResultAlt: "Result photo",
  // Chrome
  menuLabel: "Menu",
  closeMenu: "Close menu",
  skipToContent: "Skip to content",
  footerNavTitle: "Pages",
  footerToolTitle: "Try it",
  // Contact form
  contactEmailLabel: "Email for the reply",
  contactMessageLabel: "Message",
  contactSend: "Send message",
  contactSending: "Sending…",
  contactSent: "Your message was stored. We reply to the email you gave.",
  contactFailed: "Your message was not stored. Check the fields and try again.",
  contactInvalid: "Enter an email address and a message.",
  // Pricing
  priceMonthly: "Monthly",
  priceAnnual: "Annual, save $14",
  priceBillingLabel: "Billing period",
  pricePerMonth: "/month",
  pricePerYear: "/year",
  priceOnce: "once",
  priceRecommended: "Recommended",
  priceIncluded: "What is included",
  priceBuy: "Buy {name}",
  priceFreeCta: "Use the free tool",
  pricePaused: "Checkout is not open yet. Until it opens, every plan here is a description of what it will include, and the free tool is complete as it is.",
  priceTermsMonthly: "$7 billed every month. Cancel any time from your account.",
  priceTermsAnnual: "$70 billed once a year. Cancel any time from your account.",
  priceTermsPack: "$3.99 once. No subscription.",
  priceAnnualAsMonth: "about $5.83 a month",
  priceTableCaption: "Free, Pro and the credit pack side by side",
  priceComparison: "Compare the plans",
  // Legal and reading pages
  legalUpdated: "Last updated",
  legalBackTitle: "Try the cloth swap",
  legalBackLine: "The free tool is on the home page, on your own device, with no sign up.",
  legalBackAction: "Go to the cloth swap",
  // Contact
  contactNameLabel: "Your name (optional)",
  pricingRecommended: "Recommended",
  contactKindLabel: "What is it about?",
  contactKindResult: "A result that looks wrong",
  contactKindBilling: "A paid plan or a charge",
  contactKindPrivacy: "A privacy or deletion request",
  contactKindFeature: "A feature you would like",
  contactKindOther: "Something else",
  contactPrivacyNote: "The message is stored with the email you give. Do not include card numbers.",
} satisfies Record<string, string>;

export type UiStringKey = keyof typeof primary;
export type UiStrings = Record<UiStringKey, string>;

/** Each secondary language, keyed by its locale code ("es", "pt"). Written
 * for that market, not translated word for word: its examples, units and
 * genres are the ones its visitors know. A key left out shows the primary
 * text, which QA reports on that locale's pages. */
const translations: Record<string, Partial<UiStrings>> = {
};

/** The strings of one language, the primary text filling any key it lacks. */
export function uiStringsFor(language: string): UiStrings {
  const code = (language || "").trim().toLowerCase();
  const own = translations[code] ?? translations[code.split("-")[0]] ?? {};
  return { ...primary, ...own } as UiStrings;
}

/** Fill "{name}" slots: formatMessage(t.toolErrorTooLarge, { limit: "50 MB" }). */
export function formatMessage(template: string, values: Record<string, string | number>): string {
  return template.replace(/\{(\w+)\}/g, (slot, name: string) => (name in values ? String(values[name]) : slot));
}

/** A number as this language writes it (1,234.5 or 1.234,5). */
export function formatNumber(value: number, language: string, options?: Intl.NumberFormatOptions): string {
  return new Intl.NumberFormat(language || "en", options).format(value);
}

/** A price in its own currency, as this language writes it (R$ 29,90, 9,99 €). */
export function formatPrice(amount: number, currency: string, language: string): string {
  return new Intl.NumberFormat(language || "en", { style: "currency", currency }).format(amount);
}
