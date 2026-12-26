"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Fields, Field, PrimaryAction, ToolFrame } from "@/components/Layout";
import { loadPicture, locateClothing, renderSwap, cutOutGarment, shiftHue, type Box, type Picture } from "@/lib/swap-engine";
import { fitGarment } from "@/lib/swap-engine";
import { OfferCard } from "@/components/Paywall";
import { TIERS } from "@/lib/pricing-tiers";
import { track } from "@/lib/shipsite-events";

export type ToolStrings = Record<string, string> & {
  toolDropPerson: string; toolDropGarment: string; toolChoose: string; toolRemove: string;
  toolPrimaryWaiting: string; toolPrimaryReady: string; toolPrimaryAgain: string; toolOptionsLabel: string;
  toolScaleLabel: string; toolAlphaLabel: string; toolPercent: string;
  toolWorkingTitle: string; toolWorkingStageFind: string; toolWorkingStageFit: string; toolWorkingStageBlend: string;
  toolWorkingTime: string; toolWorkingCancel: string;
  toolWaitTitle: string; toolWaitButton: string; toolWaitTerms: string;
  toolResultIdle: string; toolResultWorking: string; toolTagOriginal: string; toolTagResult: string;
  toolSeamLabel: string; toolResultNote: string; toolDownload: string; toolSharper: string;
  toolErrPersonType: string; toolErrGarmentType: string; toolErrTooLarge: string; toolErrUnreadable: string;
  toolErrRun: string; toolErrCancelled: string;
  toolPersonTitle: string; toolPersonHint: string; toolGarmentTitle: string; toolGarmentHint: string;
  toolFileReady: string; toolFormats: string; toolBothReady: string; toolFilledNote: string;
  toolZoomIn: string; toolZoomOut: string; toolColourLabel: string; toolColourOriginal: string; toolColourShift: string;
};

const MAX_BYTES = 15 * 1024 * 1024;
const fmt = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
const IMAGE_TYPES = ["image/jpeg", "image/png", "image/webp"];
const isImage = (file: File) => IMAGE_TYPES.includes(file.type) || /\.(jpe?g|png|webp)$/i.test(file.name);

type SlotValue = { file: File; pic: Picture; url: string };
type Run = { out: HTMLCanvasElement; resultUrl: string; personUrl: string };
type Stage = "find" | "fit" | "blend";

function Seam({ className, style }: { className?: string; style?: React.CSSProperties }) {
  return (
    <svg className={className} style={style} viewBox="0 0 40 120" preserveAspectRatio="none" aria-hidden="true">
      <path d="M20 0 L8 15 L32 30 L8 45 L32 60 L8 75 L32 90 L8 105 L20 120" fill="none" stroke="currentColor" strokeWidth="4" strokeLinecap="round" strokeLinejoin="round" strokeDasharray="9 7" />
    </svg>
  );
}

function Slot({ id, target, title, hint, value, error, strings, onFile, onClear }: {
  id: string; target: string; title: string; hint: string; value: SlotValue | null; error: string | null;
  strings: ToolStrings; onFile: (file: File) => void; onClear: () => void;
}) {
  const input = useRef<HTMLInputElement>(null);
  const zone = useRef<HTMLDivElement>(null);
  const [over, setOver] = useState(false);
  useEffect(() => { if (error) zone.current?.focus(); }, [error]);
  const drop = (e: DragEvent) => { e.preventDefault(); setOver(false); const f = e.dataTransfer.files?.[0]; if (f) onFile(f); };
  const openPicker = () => input.current?.click();
  const body: ReactNode = value ? (
    <>
      <img className="acw-thumb" src={value.url} alt={title} />
      <span className="acw-name">{value.file.name}</span>
      <p className="acw-slot-status" role="status">{fmt(strings.toolFileReady, { name: value.file.name })}</p>
      <p className="acw-slot-hint">{strings.toolFormats}</p>
      <p className="acw-slot-hint">{strings.toolFilledNote}</p>
      <button type="button" className="acw-link" onClick={onClear}>{strings.toolRemove}</button>
    </>
  ) : (
    <>
      <span className="acw-slot-title">{title}</span>
      <span className="acw-slot-hint">{hint}</span>
      <label className="acw-file" htmlFor={target}>{strings.toolChoose}</label>
    </>
  );
  return (
    <div className="acw-slot" data-filled={value ? "" : undefined} data-invalid={error ? "" : undefined}>
      <div ref={zone} className="ss-drop acw-zone" data-over={over ? "" : undefined} data-error={error ? "" : undefined}
        tabIndex={value ? 0 : -1} role="group" aria-label={title}
        onClick={(e) => {
          const target = e.target as HTMLElement;
          if (target.closest("button, label, input")) return;
          if (value) {
            zone.current?.focus();
            return;
          }
          openPicker();
        }}
        onKeyDown={(e) => {
          if (e.key === "Enter" || e.key === " ") {
            e.preventDefault();
            if (value) zone.current?.focus();
            else openPicker();
          }
        }}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)} onDrop={drop}>
        {body}
        <input ref={input} id={target} className="acw-input" type="file" accept="image/*" name={target} title={target} data-tool-input={id.toLowerCase()} tabIndex={value ? -1 : undefined}
          onClick={(e) => { e.currentTarget.value = ""; }} onChange={(e) => { const f = e.target.files?.[0]; if (f) onFile(f); }} />
        {error ? <p className="acw-error" role="alert">{error}</p> : null}
      </div>
    </div>
  );
}

export default function ClothSwapTool({ strings: s, pricingHref }: { strings: ToolStrings; pricingHref: string }) {
  const [person, setPerson] = useState<SlotValue | null>(null);
  const [garment, setGarment] = useState<SlotValue | null>(null);
  const [personErr, setPersonErr] = useState<string | null>(null);
  const [garmentErr, setGarmentErr] = useState<string | null>(null);
  const fitRef = useRef<HTMLDivElement>(null);
  const scrolledBoth = useRef(false);
  const personHeld = useRef<SlotValue | null>(null);
  const garmentHeld = useRef<SlotValue | null>(null);
  const [scale, setScale] = useState(100);
  const [alpha, setAlpha] = useState(70);
  const [working, setWorking] = useState(false);
  const [stage, setStage] = useState<Stage>("find");
  const [progress, setProgress] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(5);
  const [run, setRun] = useState<Run | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [seam, setSeam] = useState(50);
  const [hue, setHue] = useState(0);
  const [zoom, setZoom] = useState(false);
  const token = useRef(0);
  const resultRef = useRef<HTMLDivElement>(null);
  const paywallSeen = useRef(false);
  useEffect(() => {
    if (working && !paywallSeen.current) {
      paywallSeen.current = true;
      track("paywall_shown", { where: "swap-tool", reason: "wait", moment: "wait", offer_id: "pro-intro" });
    }
  }, [working]);
  const personZone = useRef<HTMLInputElement>(null);
  const garmentZone = useRef<HTMLInputElement>(null);
  const ready = Boolean(person && garment) && !working;
  const state = working ? "working" : runError || personErr || garmentErr ? "error" : run ? "success" : "idle";

  const accept = useCallback(async (which: "person" | "garment", file: File) => {
    const set = which === "person" ? setPerson : setGarment;
    const setErr = which === "person" ? setPersonErr : setGarmentErr;
    setErr(null); setRunError(null); setRun(null);
    const held = which === "person" ? personHeld : garmentHeld;
    if (!isImage(file)) {
      if (held.current) { URL.revokeObjectURL(held.current.url); held.current = null; }
      set(null);
      setErr(which === "person" ? s.toolErrPersonType : s.toolErrGarmentType);
      return;
    }
    if (file.size > MAX_BYTES) {
      if (held.current) { URL.revokeObjectURL(held.current.url); held.current = null; }
      set(null);
      setErr(fmt(s.toolErrTooLarge, { limit: "15 MB" }));
      return;
    }
    try {
      const pic = await loadPicture(file, 1600);
      const next = { file, pic, url: URL.createObjectURL(file) };
      if (held.current) URL.revokeObjectURL(held.current.url);
      held.current = next;
      set(next);
    } catch {
      if (held.current) { URL.revokeObjectURL(held.current.url); held.current = null; }
      set(null);
      setErr(s.toolErrUnreadable);
    }
  }, [s]);

  const makeRun = (p: SlotValue, g: SlotValue, sc: number, al: number, hu: number): Run => {
    const out = renderSwap(p.pic, cutOutGarment(shiftHue(g.pic, hu)), locateClothing(p.pic), sc, al);
    const old = run;
    if (old) URL.revokeObjectURL(old.resultUrl);
    return { out, resultUrl: out.toDataURL("image/png"), personUrl: p.url };
  };

  const start = async () => {
    if (!ready) { (!person ? personZone : garmentZone).current?.focus(); return; }
    const p = person!, g = garment!;
    const my = ++token.current;
    setWorking(true); setRunError(null); setProgress(4); setStage("find"); setSecondsLeft(5);
    const t0 = performance.now();
    const tick = window.setInterval(() => {
      const el = (performance.now() - t0) / 1000;
      setProgress(Math.min(90, 4 + el * 22));
      setSecondsLeft(Math.max(1, Math.round(5 - el)));
    }, 120);
    const alive = () => token.current === my;
    try {
      await new Promise((r) => setTimeout(r, 80));
      if (!alive()) return;
      const sc = scale, al = alpha;
      setProgress(45); setStage("fit");
      const res = await fitGarment(p.file, g.file, { scale, alpha, hue });
      setStage("blend");
      await new Promise((r) => setTimeout(r, 260));
      if (!alive()) return;
      setRun({ out: res.canvas, resultUrl: res.url, personUrl: p.url });
      setSeam(50); setProgress(100);
    } catch {
      if (alive()) setRunError(s.toolErrRun);
    } finally {
      window.clearInterval(tick);
      if (alive()) setWorking(false);
    }
  };

  const cancel = () => { token.current++; setWorking(false); setRunError(s.toolErrCancelled); };

  // The options change the answer in place once a result exists.
  useEffect(() => {
    if (!run || !person || !garment || working) return;
    const id = window.setTimeout(() => {
      try { setRun(makeRun(person, garment, scale, alpha, hue)); } catch { /* keep the last result */ }
    }, 40);
    return () => window.clearTimeout(id);
  }, [scale, alpha, hue]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (run && !working) resultRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [Boolean(run && !working)]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => {
    if (!(person && garment)) { scrolledBoth.current = false; return; }
    if (scrolledBoth.current) return;
    if (!window.matchMedia("(max-width: 720px)").matches) return;
    scrolledBoth.current = true;
    fitRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" });
  }, [person, garment]);

  const clearSlot = (which: "person" | "garment") => {
    const held = which === "person" ? personHeld : garmentHeld;
    if (held.current) { URL.revokeObjectURL(held.current.url); held.current = null; }
    if (which === "person") { setPerson(null); setPersonErr(null); }
    else { setGarment(null); setGarmentErr(null); }
    setRun(null);
  };

  const download = () => {
    if (!run) return;
    run.out.toBlob((blob) => {
      if (!blob) return;
      const a = document.createElement("a");
      const base = (person?.file.name ?? "photo").replace(/\.[^.]+$/, "");
      a.href = URL.createObjectURL(blob);
      a.download = `aiclothswap-${base}.png`;
      document.body.appendChild(a); a.click(); a.remove();
      setTimeout(() => URL.revokeObjectURL(a.href), 4000);
    }, "image/png");
  };

  const onSeamKey = (e: KeyboardEvent) => {
    const step = ({ ArrowLeft: -5, ArrowRight: 5, ArrowUp: 5, ArrowDown: -5 } as Record<string, number>)[e.key];
    if (step) { e.preventDefault(); setSeam((v) => Math.min(100, Math.max(0, v + step))); }
    else if (e.key === "Home") { e.preventDefault(); setSeam(0); }
    else if (e.key === "End") { e.preventDefault(); setSeam(100); }
  };
  const dragSeam = (e: PointerEvent<HTMLSpanElement>) => {
    const el = e.currentTarget;
    const move = (ev: globalThis.PointerEvent) => {
      const r = el.parentElement!.getBoundingClientRect();
      setSeam(Math.min(100, Math.max(0, Math.round(((ev.clientX - r.left) / r.width) * 100))));
    };
    el.setPointerCapture(e.pointerId); move(e.nativeEvent);
    el.onpointermove = move;
    el.onpointerup = () => { el.onpointermove = null; el.onpointerup = null; };
  };

  const personSrc = run?.personUrl ?? person?.url ?? null;
  return (
    <div className="acw-tool-root" data-capability="swap-in-browser" data-operation="swap" data-state={state} data-error={state === "error" ? (runError ? "provider_error" : "unsupported_format") : undefined}>
    <ToolFrame id="swap-tool" label={s.toolLabel} state={state} error={state === "error" ? (runError ? "provider_error" : "unsupported_format") : undefined}
      className="acw-tool"
      input={
        <div className="acw-inputs">
          <Slot id="acwPerson" target="acwPerson" title={s.toolPersonTitle} hint={s.toolPersonHint} value={person} error={personErr} strings={s}
            onFile={(f) => accept("person", f)} onClear={() => clearSlot("person")} />
          <Seam className="acw-seam" />
          <Slot id="acwGarment" target="acwGarment" title={s.toolGarmentTitle} hint={s.toolGarmentHint} value={garment} error={garmentErr} strings={s}
            onFile={(f) => accept("garment", f)} onClear={() => clearSlot("garment")} />
          {working ? (
            <div className="acw-progress" aria-live="polite">
              <p className="acw-progress-title">{s.toolWorkingTitle}</p>
              <div className="acw-bar" role="progressbar" aria-label={s.toolWorkingTitle} aria-valuemin={0} aria-valuemax={100} aria-valuenow={Math.round(progress)}>
                <span style={{ inlineSize: `${progress}%` }} />
              </div>
              <ol className="acw-stages" data-done={stage === "blend" ? "find fit" : stage === "fit" ? "find" : undefined}>
                <li data-stage="find">{s.toolWorkingStageFind}</li>
                <li data-stage="fit">{s.toolWorkingStageFit}</li>
                <li data-stage="blend">{s.toolWorkingStageBlend}</li>
              </ol>
              <p className="acw-time">{fmt(s.toolWorkingTime, { seconds: secondsLeft })}</p>
              <button type="button" className="acw-secondary" onClick={cancel}>{s.toolWorkingCancel}</button>
            </div>
          ) : runError ? (
            <div className="acw-run-error" role="alert">
              <p>{runError}</p>
              <button type="button" className="acw-secondary" onClick={start}>{run ? s.toolPrimaryAgain : s.toolPrimaryReady}</button>
            </div>
          ) : (
            <>
              {person && garment ? <p className="acw-slot-status" role="status">{s.toolBothReady}</p> : null}
              <div ref={fitRef}>
                <PrimaryAction className="acw-primary" data-tool-primary="true" data-tool-action="primary" onClick={start} aria-disabled={!ready} aria-busy={false}
                  hint={!ready ? s.toolPrimaryWaiting : undefined}>
                  {!ready ? s.toolPrimaryWaiting : run ? s.toolPrimaryAgain : s.toolPrimaryReady}
                </PrimaryAction>
              </div>
            </>
          )}
        </div>
      }
      result={
        <div className="acw-result" ref={resultRef}>
          {run ? (
            <div className="acw-pair-wrap" data-result-in="" data-tool-output="">
              <div className={zoom ? "acw-pair zoomed" : "acw-pair"}>
                <img className="under" src={run.personUrl} alt={s.toolTagOriginal} style={{ transformOrigin: zoom ? `${seam}% 50%` : undefined }} />
                <img className="over" src={run.resultUrl} alt={s.toolTagResult} style={{ clipPath: `inset(0 0 0 ${seam}%)`, transformOrigin: zoom ? `${seam}% 50%` : undefined }} />
                <Seam className="acw-pair-seam" style={{ left: `calc(${seam}% - 14px)` }} />
                <span role="slider" tabIndex={0} aria-label={s.toolSeamLabel} aria-valuemin={0} aria-valuemax={100} aria-valuenow={seam}
                  aria-valuetext={fmt(s.toolPercent, { value: seam })} onKeyDown={onSeamKey} onPointerDown={dragSeam} style={{ left: `calc(${seam}% - 22px)` }}>
                  <output className="acw-seam-value">{fmt(s.toolPercent, { value: seam })}</output>
                </span>
                <span className="acw-tag original">{s.toolTagOriginal}</span>
                <span className="acw-tag result">{s.toolTagResult}</span>
              </div>
              <div className="acw-output">
                <p className="acw-note">{s.toolResultNote}</p>
                <div className="acw-actions">
                  <button type="button" className="acw-secondary" onClick={download} data-download="png">{s.toolDownload}</button>
                  <button type="button" className="acw-secondary" onClick={() => setZoom((z) => !z)} aria-pressed={zoom}>{zoom ? s.toolZoomOut : s.toolZoomIn}</button>
                  <a className="acw-quiet" href="/api/pay/checkout?plan=pro" data-shipsite-checkout data-product="pro">{s.toolSharper}</a>
                </div>
                <div className="acw-colours" role="group" aria-label={s.toolColourLabel}>
                  {[0, 90, 180, 270].map((deg) => (
                    <button key={deg} type="button" className="acw-swatch" aria-pressed={hue === deg}
                      aria-label={deg ? fmt(s.toolColourShift, { degrees: deg }) : s.toolColourOriginal}
                      style={{ background: deg ? `hsl(${(35 + deg) % 360} 70% 55%)` : "#FFFFFF" }}
                      onClick={() => setHue(deg)} />
                  ))}
                </div>
              </div>
            </div>
          ) : personSrc ? (
            <div className="acw-waiting" aria-live="polite">
              <div className="acw-solo"><img src={personSrc} alt={s.toolTagOriginal} /><span className="acw-tag original">{s.toolTagOriginal}</span></div>
              <p className="acw-note">{working ? s.toolResultWorking : s.toolResultIdle}</p>
              {working ? (
                <>
                  <OfferCard
                    moment="wait"
                    offer={{ id: "pack", tierId: "pack", button: s.toolWaitButton, terms: s.toolWaitTerms, href: "/api/pay/checkout?plan=pack" }}
                    title={s.toolWaitTitle}
                    bullets={TIERS.find((t) => t.id === "pack")?.points ?? []}
                  />
                  <a className="acw-quiet" href="/api/pay/checkout?plan=pro" data-shipsite-checkout data-product="pro">{s.toolProCompare}</a>
                </>
              ) : null}
            </div>
          ) : (
            <p className="acw-note acw-idle">{s.toolResultIdle}</p>
          )}
        </div>
      }
      options={
        <Fields>
          <Field label={s.toolScaleLabel} htmlFor="acwscale" value={fmt(s.toolPercent, { value: scale })}>
            <input id="acwscale" type="range" min={30} max={200} step={1} value={scale} onChange={(e) => setScale(Number(e.target.value))} />
          </Field>
          <Field label={s.toolAlphaLabel} htmlFor="acwalpha" value={fmt(s.toolPercent, { value: alpha })}>
            <input id="acwalpha" type="range" min={20} max={100} step={1} value={alpha} onChange={(e) => setAlpha(Number(e.target.value))} />
          </Field>
        </Fields>
      }
      optionsLabel={s.toolOptionsLabel}
    />
    </div>
  );
}
