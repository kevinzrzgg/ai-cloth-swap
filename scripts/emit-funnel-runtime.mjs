// Writes lib/shipsite-funnel.js (declared by lib/shipsite-funnel.d.ts): the selling funnel's delegate that
// reports paywall_shown and cta_click from the data-shipsite-paywall / data-shipsite-cta marks.
import fs from "node:fs";
const src = `export function installShipsiteFunnel(track) {
  const w = window;
  if (w.__shipsiteFunnel) return w.__shipsiteFunnel;
  const props = (el) => ({
    moment: el.getAttribute("data-shipsite-moment") || "",
    offer: el.getAttribute("data-shipsite-offer") || "",
    variant: el.getAttribute("data-shipsite-variant") || "",
    ...(el.getAttribute("data-product") ? { product: el.getAttribute("data-product") } : {}),
    ...(el.getAttribute("data-experiment") ? { experiment: el.getAttribute("data-experiment") } : {}),
  });
  const shown = new WeakSet();
  const read = (root) => {
    if (!root || root.nodeType !== 1) return;
    const all = root.matches && root.matches("[data-shipsite-paywall]") ? [root] : [];
    for (const el of all.concat(Array.from(root.querySelectorAll ? root.querySelectorAll("[data-shipsite-paywall]") : []))) {
      if (!shown.has(el)) { shown.add(el); track("paywall_shown", { ...props(el), where: props(el).moment }); }
    }
    const ctas = root.matches && root.matches("[data-shipsite-cta]") ? [root] : [];
    for (const el of ctas.concat(Array.from(root.querySelectorAll ? root.querySelectorAll("[data-shipsite-cta]") : []))) {
      if (el.__ctaBound) continue;
      el.__ctaBound = true;
      el.addEventListener("click", () => track("cta_click", { ...props(el), where: props(el).moment }));
    }
  };
  const scan = () => read(w.document.body);
  const mo = new MutationObserver((ms) => { for (const m of ms) for (const n of m.addedNodes) read(n); });
  if (w.document.body) { mo.observe(w.document.body, { childList: true, subtree: true }); scan(); }
  else w.addEventListener("DOMContentLoaded", () => { mo.observe(w.document.body, { childList: true, subtree: true }); scan(); });
  w.__shipsiteFunnel = { disconnect: () => mo.disconnect() };
  return w.__shipsiteFunnel;
}
`;
fs.writeFileSync("lib/shipsite-funnel.js", src);
console.log("wrote lib/shipsite-funnel.js");
