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
  toolScaleLabel: "Fit size (20–300)",
  toolAlphaLabel: "Fit opacity (30–100)",
  toolRotationLabel: "Fit rotation (−45–45)",
  toolFeatherLabel: "Edge feather (5–120)",
  toolOffsetLabel: "Vertical offset (20–90)",
  toolDegrees: "{value}°",
  toolPixels: "{value} px",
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
  toolTagResult: "Swapped result",
  toolSeamLabel: "Comparison position",
  toolResultNote: "Face, body shape and background are unchanged.",
  toolDownload: "Download result",
  toolShare: "Share",
  toolShareText: "Made with AI Cloth Swap — {url}",
  toolShareCopied: "Copied the link to share — it opens AI Cloth Swap.",
  toolShareError: "Sharing did not open here. Your result is still here — download it as a PNG and share it from your files.",
  toolStartAgain: "Start again",
  toolConsent: "Swap only photos you have the right to use — no indecent content, and never someone else's likeness without permission.",
  toolErrPersonType: "Choose an image file for your photo.",
  toolErrGarmentType: "Choose an image file for the garment.",
  toolErrTooLarge: "This picture is over {limit}. Use a smaller file.",
  toolErrUnreadable: "This picture could not be opened. Try another JPEG, PNG or WebP.",
  toolErrRun: "The garment could not be fitted. Try a clearer, front-on photo and try again.",
  toolErrCancelled: "Cancelled. Your pictures are still here.",
  toolSampleTry: "Try it on a sample photo",
  toolSampleBusy: "Loading the sample…",
  toolSampleNote: "A sample picture the site drew, swapped on your device — nothing uploads.",
  toolSampleError: "The sample could not be loaded. Check your connection and try again.",
  toolResultTitle: "Keep every swap this sharp",
  toolResultButton: "Get the Credit pack, $2.99",
  toolResultTerms: "65 cloud swaps to use whenever you like, nothing renews",
  toolProCompare: "Or 65 swaps for $2.99 — one payment, they never expire",
  toolZoomIn: "Zoom in",
  toolZoomOut: "Zoom out",
  toolColourLabel: "Try the garment in another colour",
  toolColourOriginal: "Original colour",
  toolColourShift: "Colour shifted {degrees} degrees",
  homeFaqTitle: "Questions",
  homeSwapNow: "Add both pictures",
  homeClosing: "Swap my clothes now",
  homePackCta: "Get the Credit pack, $2.99",
  homePackNote: "65 cloud swaps, to use whenever you like — nothing renews.",
  homeProCompare: "Pro: $9 a month, 270 swaps a month — first month $3.99.",
  homeProCta: "Try Pro — $3.99 first month",
  homeProNote: "270 cloud swaps a month, cancel any time",
  homePackLine: "Or 65 swaps for $2.99 once — they never expire.",
  homePackCompare: "Get the Credit pack",
  homeTierColPlan: "Plan",
  homeFreeName: "Free",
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
  toolPersonHint: "One person, standing",
  toolGarmentTitle: "The garment",
  toolGarmentHint: "A top, jacket or dress",
  toolLabel: "Cloth swap tool",
  toolPresetsLabel: "Outfit presets",
  toolPresetsSummary: "Outfit presets — {count} ready outfits, or describe your own",
  toolPresetOwn: "Presets are drawn outfits the tool fits for you; a photo of your own clothes works just as well in the slot above.",
  toolPresetApplied: "{name} added to the garment slot",
  toolCatAll: "All",
  toolCatTops: "Tops",
  toolCatDresses: "Dresses",
  toolCatOuterwear: "Outerwear",
  toolDescribeLabel: "Describe the outfit",
  toolDescribePlaceholder: "e.g. red summer dress",
  toolDescribeMatches: "{count} presets match — pick one below",
  toolDescribeNone: "No preset matches “{query}”.",
  toolDescribeCloud: "Pro’s cloud swap generates any outfit from your words — see plans",
  toolScopeLabel: "Swap range",
  toolScopeWhole: "Whole outfit",
  toolScopeTop: "Top only",
  toolScopeBottom: "Bottom only",
  toolTypeHintTop: "This garment reads as a top or jacket — the “Top only” range fits it best.",
  toolTypeHintFull: "This garment reads as a full-length piece — the “Whole outfit” range fits it best.",
  toolTypeHintWide: "A wide piece — the “Whole outfit” range with a smaller fit size usually works.",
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
  toolFileReady: "{name} ready",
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
  priceAnnual: "Annual, save $12",
  priceBillingLabel: "Billing period",
  pricePerMonth: "/month",
  pricePerYear: "/year",
  priceOnce: "once",
  priceRecommended: "Recommended",
  priceIncluded: "What is included",
  priceBuy: "Buy {name}",
  priceFreeCta: "Use the free tool",
  pricePaused: "Checkout is not open yet. Until it opens, every plan here is a description of what it will include, and the free tool is complete as it is.",
  priceTermsMonthly: "$9 billed every month (first month $3.99). Cancel any time from your account.",
  priceTermsAnnual: "$60 billed once a year. Cancel any time from your account.",
  priceTermsPack: "$2.99 once. No subscription.",
  priceAnnualAsMonth: "about $5.00 a month",
  priceTableCaption: "Free, Pro and the credit pack side by side",
  priceComparison: "Compare the plans",
  // Legal and reading pages
  legalUpdated: "Last updated",
  legalBackTitle: "Try the cloth swap",
  legalBackLine: "The free tool is on the home page, on your own device, with no sign up.",
  legalBackAction: "Go to the cloth swap",
  docToc: "On this page",
  docUpdated: "Last updated {date}",
  photoTipsAlt: "A silhouette of a person standing in front of a fence, against a bright sunset sky",
  photoTipsCaption: "A standing, full-length photo taken square to the camera — the pose that fits best.",
  photoTipsCredit: "Photo: Zura Modebadze via Pexels",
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
  // Recovering a missing hashed chunk (a deploy replaced the files an open tab holds)
  chunkErrorKeep: "Part of this page could not load. Your photos, edits and results are still here.",
  chunkRetry: "Reload",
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
