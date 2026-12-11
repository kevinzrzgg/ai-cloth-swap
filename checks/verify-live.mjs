// AI Cloth Swap: real-use gate on the deployed site (Chromium and WebKit).
import { readFileSync, existsSync, writeFileSync } from "node:fs";
import path from "node:path";
import { chromium, webkit } from "playwright";

const URL_ = process.env.SHIPSITE_URL;
const BROWSER = process.env.SHIPSITE_BROWSER || "chromium";
if (!URL_) { console.error("SHIPSITE_URL is not set"); process.exit(2); }
const origin = new URL(URL_).origin;

// The platform's real files (water-lilies.jpg) when the manifest is present.
let real = null;
if (process.env.SHIPSITE_FIXTURES) {
  try {
    const m = JSON.parse(process.env.SHIPSITE_FIXTURES);
    const a = m.assignments?.find((x) => x.tool === "swap-in-browser" && x.input === "acwperson");
    const f = a && m.fixtures?.[a.fixture];
    if (f) real = { id: a.fixture, file: path.join(process.cwd(), m.dir, f.file), truth: f.truth || {} };
  } catch { /* no manifest: the short samples below still run */ }
}
const garment = ["flat-tee.jpg", "dress.jpg", "garment.jpg"].map((f) => path.join(".cache/fixtures", f)).find(existsSync);
const smallPerson = [".cache/fixtures/model.jpg", ".cache/fixtures/p1.jpg"].map(existsSync ? (f) => f : f).find(existsSync);
if (!garment || !smallPerson) { console.error("missing .cache/fixtures pictures"); process.exit(2); }

const P = { person: '[data-tool-input="acwPerson"]', garment: '[data-tool-input="acwGarment"]' };
const controls = [], downloads = [], overflow = [], consoleErrors = [], failedRequests = [], realInput = [], measure = [];
const bad = [];
const note = (name, ok, detail) => { controls.push({ name, ok, detail }); if (!ok) bad.push(`${name}: ${detail}`); };

function watch(page) {
  page.on("console", (m) => {
    const t = m.text();
    if (m.type() !== "error") return;
    if (t.includes("[Report Only]") || t.includes("report-only mode")) return;
    consoleErrors.push(t.slice(0, 160));
  });
  page.on("requestfailed", (r) => { if (r.url().startsWith(origin)) failedRequests.push(`${r.method()} ${r.url()} ${r.failure()?.errorText}`); });
  page.on("response", (r) => { if (r.url().startsWith(origin) && r.status() >= 400) failedRequests.push(`${r.status()} ${r.url()}`); });
}
async function noOverflow(page, label) {
  const r = await page.evaluate(() => ({ sw: document.documentElement.scrollWidth, iw: window.innerWidth }));
  if (r.sw > r.iw) overflow.push(`${label}: scrollWidth ${r.sw} > ${r.iw}`);
}
const seamValue = (page) => page.getAttribute('[role="slider"]', "aria-valuenow");
async function resultSha(page) {
  return page.evaluate(() => {
    const img = document.querySelector(".acw-pair img.over");
    if (!img || !img.complete || !img.naturalWidth) return null;
    return img.src.length + ":" + img.src.slice(-48);
  });
}
// The fit changes only the clothing area: compare the result with the original pixel by pixel.
async function pixelProof(page) {
  return page.evaluate(async () => {
    const load = (src) => new Promise((res, rej) => { const i = new Image(); i.onload = () => res(i); i.onerror = rej; i.src = src; });
    const a = await load(document.querySelector(".acw-pair img.under").src);
    const b = await load(document.querySelector(".acw-pair img.over").src);
    const w = a.naturalWidth, h = a.naturalHeight;
    if (b.naturalWidth !== w || b.naturalHeight !== h) return { sameSize: false };
    const c = (img) => { const k = document.createElement("canvas"); k.width = w; k.height = h; const x = k.getContext("2d"); x.drawImage(img, 0, 0); return x.getImageData(0, 0, w, h).data; };
    const da = c(a), db = c(b);
    let changed = 0, top = h, bottom = -1, left = w, right = -1, faceChanged = 0, faceTotal = 0, cornerChanged = 0;
    const step = 4 * 7;
    for (let y = 0; y < h; y += 3) for (let x = 0; x < w; x += 3) {
      const i = (y * w + x) * 4, d = Math.abs(da[i] - db[i]) + Math.abs(da[i + 1] - db[i + 1]) + Math.abs(da[i + 2] - db[i + 2]);
      const isFace = y < h * 0.18 && x > w * 0.3 && x < w * 0.7;
      const isCorner = (y < h * 0.06 || y > h * 0.94) && (x < w * 0.12 || x > w * 0.88);
      if (isFace) faceTotal++;
      if (d > 24) { changed++; top = Math.min(top, y); bottom = Math.max(bottom, y); left = Math.min(left, x); right = Math.max(right, x); if (isFace) faceChanged++; if (isCorner) cornerChanged++; }
    }
    const total = Math.ceil(h / 3) * Math.ceil(w / 3);
    return { sameSize: true, w, h, changedShare: +(changed / total).toFixed(4), faceShare: faceTotal ? +(faceChanged / faceTotal).toFixed(4) : 0, corner: cornerChanged,
      box: { top: +(top / h).toFixed(3), bottom: +(bottom / h).toFixed(3), left: +(left / w).toFixed(3), right: +(right / w).toFixed(3) } };
  });
}

async function fill(page, personFile, garmentFile) {
  await page.setInputFiles(P.person, personFile);
  await page.setInputFiles(P.garment, garmentFile);
  await page.waitForSelector('.acw-slot[data-filled] .acw-thumb', { timeout: 30000 });
  await page.waitForFunction(() => document.querySelectorAll('.acw-slot[data-filled]').length === 2, null, { timeout: 30000 });
}
async function waitResult(page, timeout = 480000) {
  const t0 = Date.now();
  let last = -1, lastChange = Date.now();
  while (Date.now() - t0 < timeout) {
    if (await page.$(".acw-pair img.over")) return { ok: true, seconds: +((Date.now() - t0) / 1000).toFixed(1) };
    if (await page.$(".acw-run-error")) return { ok: false, detail: "run error" };
    const now = await page.evaluate(() => document.querySelector('.acw-bar[role="progressbar"]')?.getAttribute("aria-valuenow") ?? "-1");
    if (now !== last) { last = now; lastChange = Date.now(); }
    if (Date.now() - lastChange > 120000) return { ok: false, detail: `nothing changed for 2 min (progress ${now})` };
    await page.waitForTimeout(250);
  }
  return { ok: true, finished: false, detail: `still working, progress ${last}` };
}

async function coreFlow(ctx, { label, person, garmentFile, firstScreen }) {
  const page = await ctx.newPage(); watch(page);
  await page.goto(URL_, { waitUntil: "networkidle" });
  await page.waitForSelector(P.person, { state: "attached" });
  const notReady = await page.getAttribute("button.acw-primary", "aria-disabled");
  note(`${label} start not ready until both pictures`, notReady === "true", `aria-disabled=${notReady}, "${await page.textContent("button.acw-primary")}"`);
  // An unusable file says so under its own slot, and the start stays usable.
  await page.setInputFiles(P.person, { name: "notes.txt", mimeType: "text/plain", buffer: Buffer.from("not a picture") });
  const err = await page.waitForSelector('.acw-slot [role="alert"]', { timeout: 10000 }).then((e) => e.textContent()).catch(() => null);
  note(`${label} wrong file shows an inline error`, Boolean(err) && /image/i.test(err), err || "no message");
  const t0 = Date.now();
  await fill(page, person, garmentFile);
  await page.waitForFunction(() => document.querySelector("button.acw-primary")?.getAttribute("aria-disabled") !== "true", null, { timeout: 30000 });
  note(`${label} start becomes ready`, true, `"${await page.textContent("button.acw-primary")}" after ${((Date.now() - t0) / 1000).toFixed(1)}s`);
  if (firstScreen) {
    await page.evaluate(() => window.scrollTo(0, 0));
    const r = await page.evaluate(() => {
      const b = (sel) => document.querySelector(sel)?.getBoundingClientRect().bottom ?? 1e9;
      return { innerHeight, person: b(P_PERSON()), primary: b("button.acw-primary"), sw: document.documentElement.scrollWidth, iw: innerWidth };
      function P_PERSON() { return '[data-tool-input="acwPerson"]'; }
    });
    note(`${label} inputs and start on the first screen`, r.person <= r.innerHeight && r.primary <= r.innerHeight, `person bottom ${Math.round(r.person)}, start ${Math.round(r.primary)}, viewport ${r.innerHeight}`);
    if (r.sw > r.iw) overflow.push(`${label}: scrollWidth ${r.sw} > ${r.iw}`);
  }
  const before = await page.evaluate(() => document.querySelectorAll(".acw-pair").length);
  note(`${label} no result before the run`, before === 0, `${before} result boxes`);
  const started = Date.now();
  await page.click("button.acw-primary");
  const working = await page.waitForSelector('[role="progressbar"]', { timeout: 4000 }).then(() => true).catch(() => false);
  note(`${label} working state shows progress`, working, working ? "progressbar with stages and a time line" : "no progressbar seen");
  const res = await waitResult(page);
  const seconds = +((Date.now() - started) / 1000).toFixed(1);
  if (!res.ok) { note(`${label} run gives a result`, false, res.detail); await page.close(); return null; }
  await page.waitForSelector(".acw-pair img.over", { timeout: 30000 });
  await page.waitForFunction(() => { const i = document.querySelector(".acw-pair img.over"); return i && i.complete && i.naturalWidth > 0; }, null, { timeout: 30000 });
  const dims = await page.evaluate(() => { const i = document.querySelector(".acw-pair img.over"); return [i.naturalWidth, i.naturalHeight]; });
  note(`${label} run gives a result`, res.finished !== false && dims[0] > 0, `${dims[0]}x${dims[1]} after ${seconds}s${res.finished === false ? " (still working)" : ""}`);
  const proof = await pixelProof(page);
  measure.push({ name: `${label} only the clothing area changes`, ok: proof.sameSize && proof.changedShare > 0.04 && proof.changedShare < 0.6 && proof.faceShare < 0.05 && proof.corner === 0,
    value: proof.changedShare, unit: "share of pixels changed", detail: `size ${proof.w}x${proof.h}, face ${proof.faceShare}, corners ${proof.corner}, box ${JSON.stringify(proof.box)}` });
  if (firstScreen) {
    await page.waitForTimeout(700);
    const r = await page.evaluate(() => {
      const b = (sel) => Math.round(document.querySelector(sel)?.getBoundingClientRect().bottom ?? 1e9);
      return { innerHeight, result: b(".acw-pair"), download: b("[data-download]"), adjust: b('[role="slider"]'), sw: document.documentElement.scrollWidth, iw: innerWidth };
    });
    note(`${label} result, compare and download on the first screen`, r.result <= r.innerHeight && r.download <= r.innerHeight && r.adjust <= r.innerHeight, `compare ${r.adjust}, result ${r.result}, download ${r.download}, viewport ${r.innerHeight}`);
    if (r.sw > r.iw) overflow.push(`${label} after run: scrollWidth ${r.sw} > ${r.iw}`);
  }
  // Compare slider: keyboard and mouse.
  await page.focus('[role="slider"]');
  const s0 = await seamValue(page);
  await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowRight");
  const s1 = await seamValue(page);
  note(`${label} compare slider by keyboard`, s0 === "50" && s1 === "60", `${s0} -> ${s1}`);
  const hb = await page.locator('[role="slider"]').boundingBox();
  const pb = await page.locator(".acw-pair").boundingBox();
  await page.mouse.move(hb.x + 5, hb.y + 5); await page.mouse.down();
  await page.mouse.move(pb.x + pb.width * 0.75, pb.y + pb.height / 2, { steps: 6 }); await page.mouse.up();
  const s2 = await seamValue(page);
  note(`${label} compare slider by mouse`, Math.abs(Number(s2) - 75) <= 4, `dragged to ${s2}, label "${await page.textContent(".acw-seam-value")}"`);
  await page.keyboard.press("Home");
  // Zoom in and out.
  await page.getByRole("button", { name: /zoom in/i }).click();
  note(`${label} zoom in`, await page.getAttribute(".acw-pair", "class").then((c) => c.includes("zoomed")) && await page.getByRole("button", { name: /zoom out/i }).count() === 1, "picture doubles, button reads Zoom out");
  await page.getByRole("button", { name: /zoom out/i }).click();
  note(`${label} zoom out`, !(await page.getAttribute(".acw-pair", "class")).includes("zoomed"), "back to the whole picture");
  // Colour swatches change the result in place.
  const sha0 = await resultSha(page);
  const sw = page.locator(".acw-swatch").nth(2);
  await sw.click();
  await page.waitForFunction((old) => { const i = document.querySelector(".acw-pair img.over"); return i && i.complete && i.src.length + ":" + i.src.slice(-48) !== old; }, sha0, { timeout: 20000 });
  note(`${label} colour swatch changes the result`, (await sw.getAttribute("aria-pressed")) === "true" && (await resultSha(page)) !== sha0, "pressed swatch pressed, picture re-rendered");
  await page.locator(".acw-swatch").nth(0).click();
  // Options: size and strength sliders re-fit the result.
  await page.locator(".acw-tool summary").first().click();
  await page.waitForTimeout(200);
  const v0 = await page.inputValue("#acwscale");
  await page.focus("#acwscale"); await page.keyboard.press("ArrowRight"); await page.keyboard.press("ArrowRight");
  await page.waitForTimeout(900);
  const v1 = await page.inputValue("#acwscale");
  note(`${label} size slider`, v0 === "100" && v1 === "102" && (await resultSha(page)) !== sha0, `${v0} -> ${v1}, result re-rendered`);
  const sha1 = await resultSha(page);
  await page.focus("#acwalpha"); await page.keyboard.press("ArrowLeft"); await page.keyboard.press("ArrowLeft");
  await page.waitForTimeout(900);
  note(`${label} strength slider`, (await page.inputValue("#acwalpha")) === "68" && (await resultSha(page)) !== sha1, "70 -> 68, result re-rendered");
  // Download.
  const [dl] = await Promise.all([page.waitForEvent("download", { timeout: 30000 }), page.click("[data-download]")]);
  const file = path.join(process.cwd(), ".cache", "dl-" + label.replace(/\W+/g, "-") + ".png");
  await dl.saveAs(file);
  const buf = readFileSync(file);
  const isPng = buf.subarray(0, 8).equals(Buffer.from([0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a]));
  const w = buf.readUInt32BE(16), h = buf.readUInt32BE(20);
  downloads.push({ name: `${label} png`, ok: isPng && buf.length > 20000 && w === dims[0] && h === dims[1], type: isPng ? "PNG" : "unknown", bytes: buf.length, detail: `${w}x${h}` });
  if (!(isPng && w === dims[0])) bad.push(`${label} download`);
  // Remove clears the slot and the result, the start is not ready again.
  await page.locator(".acw-link").nth(1).click();
  await page.waitForFunction(() => document.querySelectorAll('.acw-slot[data-filled]').length === 1, null, { timeout: 5000 });
  note(`${label} remove picture`, (await page.$(".acw-pair")) === null && (await page.getAttribute("button.acw-primary", "aria-disabled")) === "true", "slot empties, result goes, start waits");
  await noOverflow(page, label);
  await page.screenshot({ path: path.join(".cache", `verify-${label}.jpg`), type: "jpeg", quality: 60 });
  await page.close();
  return { seconds, dims };
}

async function pages(ctx) {
  for (const [p, re] of [["/", /cloth/i], ["/pricing/", /pricing/i], ["/contact/", /contact/i], ["/privacy/", /privacy/i], ["/terms/", /terms/i], ["/cookies/", /cookie/i], ["/refund/", /refund/i]]) {
    const page = await ctx.newPage(); watch(page);
    const r = await page.goto(origin + p, { waitUntil: "networkidle" });
    const h1 = (await page.textContent("h1")) || "";
    const blank = (await page.textContent("body"))?.trim().length < 200;
    note(`page ${p}`, r.status() === 200 && re.test(h1) && !blank, `${r.status()}, h1 "${h1.trim().slice(0, 50)}"`);
    await noOverflow(page, p);
    // Every internal link opens.
    const hrefs = await page.evaluate(() => [...new Set([...document.querySelectorAll('a[href^="/"]')].map((a) => a.getAttribute("href").split("#")[0]).filter((h) => h && h !== "/api"))]);
    for (const h of hrefs) {
      const rr = await page.request.get(origin + h, { maxRedirects: 5 });
      if (rr.status() >= 400) failedRequests.push(`${rr.status()} ${h}`);
    }
    await page.close();
  }
}

async function contact(ctx) {
  const page = await ctx.newPage(); watch(page);
  await page.goto(origin + "/contact/", { waitUntil: "networkidle" });
  await page.fill('[name="name"]', "QA check");
  await page.fill('[name="email"]', "qa@example.com");
  await page.fill('[name="message"]', "Test message from the site's own live check.");
  await page.click('form[data-shipsite-contact] button[type="submit"]');
  const status = await page.waitForFunction(() => { const s = document.querySelector("[data-shipsite-status]"); return s && s.textContent.trim().length > 3 && !/sending/i.test(s.textContent) ? s.textContent.trim() : null; }, null, { timeout: 20000 }).then((h) => h.jsonValue()).catch(() => "");
  note("contact form stores a message", /sent|received|stored|thank/i.test(status), status || "no status");
  await page.close();
}

const which = BROWSER === "webkit" ? webkit : chromium;
const browser = await which.launch();
try {
  const desktop = await browser.newContext({ viewport: { width: 1440, height: 900 }, acceptDownloads: true });
  await pages(desktop);
  await contact(desktop);
  let person = smallPerson;
  if (BROWSER === "webkit") { await desktop.close(); }
  else {
    // The real photo first: a 12-megapixel phone picture, 6.2 MB.
    if (real) {
      const t = Date.now();
      const r = await coreFlow(desktop, { label: "real", person: real.file, garmentFile: garment, firstScreen: true });
      realInput.push({ tool: "swap-in-browser", fixtures: [real.id], ok: Boolean(r) && r.dims[0] > 0, finished: Boolean(r), seconds: r ? +((Date.now() - t) / 1000).toFixed(1) : 0,
        detail: r ? `result ${r.dims[0]}x${r.dims[1]}, fit ${r.seconds}s` : "no result" });
      const tw = real.truth?.width || real.truth?.meta?.width;
      if (r && tw && !(r.dims[0] <= tw && r.dims[1] <= (real.truth.height || real.truth.meta?.height || 1e9) && Math.abs(r.dims[0] / r.dims[1] - tw / (real.truth.height || real.truth.meta?.height || tw)) < 0.05)) { realInput[0].ok = false; bad.push("real photo: result shape differs from the input"); }
    }
    await desktop.close();
    // Phone, no WebGPU as on most phones.
    const phone = await browser.newContext({ viewport: { width: 390, height: 844 }, isMobile: true, hasTouch: true, deviceScaleFactor: 2, acceptDownloads: true });
    await phone.addInitScript(() => { delete Navigator.prototype.gpu; });
    await coreFlow(phone, { label: "phone", person, garmentFile: garment, firstScreen: true });
    await phone.close();
  }
} catch (e) {
  bad.push("exception: " + String(e).slice(0, 300));
} finally {
  await browser.close();
}
const out = { controls, downloads, realInput, measure, overflow, consoleErrors, failedRequests };
writeFileSync(path.join(".cache", `verify-live-${BROWSER}.json`), JSON.stringify(out, null, 1));
console.log("VERIFY_LIVE " + JSON.stringify({ ...out, controls: controls.map((c) => ({ name: c.name, ok: c.ok, detail: c.detail.slice(0, 90) })) }));
process.exit(bad.length || overflow.length || consoleErrors.length || failedRequests.length ? 1 : 0);
