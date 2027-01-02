"use client";

import { useCallback, useEffect, useRef, useState, type DragEvent, type KeyboardEvent, type PointerEvent, type ReactNode } from "react";
import { Fields, Field, PrimaryAction, ToolFrame } from "@/components/Layout";
import { loadPicture, locateClothing, renderSwap, cutOutGarment, shiftHue, type Box, type Picture } from "@/lib/swap-engine";
import { PRESETS, PRESET_COLOURS, matchPresets, presetFile, type Preset, type PresetCategory } from "@/lib/presets";
import { OfferCard } from "@/components/Paywall";
import { TIERS } from "@/lib/pricing-tiers";
import { track } from "@/lib/shipsite-events";

export type ToolStrings = Record<string, string> & {
  toolDropPerson: string; toolDropGarment: string; toolChoose: string; toolRemove: string;
  toolPrimaryWaiting: string; toolPrimaryReady: string; toolPrimaryAgain: string; toolOptionsLabel: string;
  toolScaleLabel: string; toolAlphaLabel: string; toolRotationLabel: string; toolFeatherLabel: string; toolOffsetLabel: string; toolPercent: string; toolDegrees: string; toolPixels: string;
  toolPresetsLabel: string; toolPresetsSummary: string; toolPresetOwn: string; toolPresetApplied: string;
  toolCatAll: string; toolCatTops: string; toolCatDresses: string; toolCatOuterwear: string;
  toolDescribeLabel: string; toolDescribePlaceholder: string; toolDescribeMatches: string; toolDescribeNone: string; toolDescribeCloud: string;
  toolScopeLabel: string; toolScopeWhole: string; toolScopeTop: string; toolScopeBottom: string;
  toolTypeHintTop: string; toolTypeHintFull: string; toolTypeHintWide: string;
  toolWorkingTitle: string; toolWorkingStageFind: string; toolWorkingStageFit: string; toolWorkingStageBlend: string;
  toolWorkingTime: string; toolWorkingCancel: string;
  toolResultIdle: string; toolResultWorking: string; toolTagOriginal: string; toolTagResult: string;
  toolSeamLabel: string; toolResultNote: string; toolDownload: string; toolResultButton: string; toolResultTerms: string;
  toolErrPersonType: string; toolErrGarmentType: string; toolErrTooLarge: string; toolErrUnreadable: string;
  toolErrRun: string; toolErrCancelled: string;
  toolSampleTry: string; toolSampleBusy: string; toolSampleNote: string; toolSampleError: string;
  toolPersonTitle: string; toolPersonHint: string; toolGarmentTitle: string; toolGarmentHint: string;
  toolZoomIn: string; toolZoomOut: string; toolColourLabel: string; toolColourOriginal: string; toolColourShift: string;
};

const MAX_BYTES = 15 * 1024 * 1024;
const fmt = (s: string, vars: Record<string, string | number>) => s.replace(/\{(\w+)\}/g, (_, k) => String(vars[k] ?? ""));
const isImage = (file: File) => file.type.startsWith("image/") || /\.(jpe?g|png|webp|gif|avif|bmp)$/i.test(file.name);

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
  const body: ReactNode = value ? (
    <>
      <img className="acw-thumb" src={value.url} alt="" />
      <span className="acw-name">{value.file.name}</span>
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
        tabIndex={-1} role="group" aria-label={title ? title : undefined}
        onClick={value ? undefined : (e) => { if (!(e.target as HTMLElement).closest("button, a, label")) input.current?.click(); }}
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
  const [scale, setScale] = useState(100);
  const [alpha, setAlpha] = useState(100);
  const [rotation, setRotation] = useState(0);
  const [feather, setFeather] = useState(30);
  const [offsetY, setOffsetY] = useState(50);
  const [working, setWorking] = useState(false);
  const [stage, setStage] = useState<Stage>("find");
  const [progress, setProgress] = useState(0);
  const [secondsLeft, setSecondsLeft] = useState(5);
  const [run, setRun] = useState<Run | null>(null);
  const [runError, setRunError] = useState<string | null>(null);
  const [seam, setSeam] = useState(50);
  const [hue, setHue] = useState(0);
  const [zoom, setZoom] = useState(false);
  const [scope, setScope] = useState<"whole" | "top" | "bottom">("whole");
  const [presetCategory, setPresetCategory] = useState<PresetCategory | "all">("all");
  const [describe, setDescribe] = useState("");
  const [appliedPreset, setAppliedPreset] = useState<string | null>(null);
  const [presetBusy, setPresetBusy] = useState(false);
  const token = useRef(0);
  const resultRef = useRef<HTMLDivElement>(null);
  const [sampleBusy, setSampleBusy] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);
  const paywallSeen = useRef(false);
  const sampleRun = useRef(false);
  useEffect(() => {
    if (run && !paywallSeen.current) {
      // The sample's own result (data-shipsite-sample) never enters the funnel counts.
      if (sampleRun.current) return;
      paywallSeen.current = true;
      track("paywall_shown", { where: "swap-tool", reason: "result", moment: "result", offer_id: "pack" });
    }
  }, [run]);
  const personZone = useRef<HTMLInputElement>(null);
  const garmentZone = useRef<HTMLInputElement>(null);
  const ready = Boolean(person && garment) && !working;
  const state = working ? "working" : runError || personErr || garmentErr ? "error" : run ? "success" : "idle";

  const accept = useCallback(async (which: "person" | "garment", file: File) => {
    const set = which === "person" ? setPerson : setGarment;
    const setErr = which === "person" ? setPersonErr : setGarmentErr;
    setErr(null); setRunError(null); setRun(null);
    if (!isImage(file)) { setErr(which === "person" ? s.toolErrPersonType : s.toolErrGarmentType); return; }
    if (file.size > MAX_BYTES) { set(null); setErr(fmt(s.toolErrTooLarge, { limit: "15 MB" })); return; }
    try {
      const pic = await loadPicture(file, 1600);
      set({ file, pic, url: URL.createObjectURL(file) });
    } catch {
      set(null);
      setErr(s.toolErrUnreadable);
    }
  }, [s]);

  // The swap range narrows where the garment may land: the whole clothing box,
  // its upper part (tops, jackets) or its lower part (trousers, skirts).
  const scopeBox = (b: Box, rg: "whole" | "top" | "bottom"): Box =>
    rg === "top" ? { ...b, h: b.h * 0.52 }
    : rg === "bottom" ? { ...b, y: b.y + b.h * 0.55, h: b.h * 0.45 }
    : b;
  const makeRun = (p: SlotValue, g: SlotValue, sc: number, al: number, hu: number, ro: number, fe: number, oy: number, rg: "whole" | "top" | "bottom" = "whole"): Run => {
    const out = renderSwap(p.pic, cutOutGarment(shiftHue(g.pic, hu)), scopeBox(locateClothing(p.pic), rg), sc, al, ro, fe, oy);
    const old = run;
    if (old) URL.revokeObjectURL(old.resultUrl);
    return { out, resultUrl: out.toDataURL("image/png"), personUrl: p.url };
  };

  // A preset is a drawn outfit: the tool paints it on a canvas and feeds the
  // normal on-device pipeline, exactly like an uploaded garment photo.
  const applyPreset = async (preset: Preset, colour: { name: string; hex: string }) => {
    setPresetBusy(true);
    try {
      const file = await presetFile(preset, colour.hex, colour.name);
      await accept("garment", file);
      setAppliedPreset(preset.id);
    } catch {
      setGarmentErr(s.toolErrGarmentType);
    } finally {
      setPresetBusy(false);
    }
  };

  // The sample: the site's own drawn model photo plus a drawn preset garment,
  // run through the same on-device pipeline as any upload. Marked
  // data-shipsite-sample in the DOM so sample actions stay out of counts.
  const loadSample = async () => {
    if (sampleBusy || working) return;
    setSampleBusy(true);
    try {
      const res = await fetch("/images/sample/model-front.png");
      if (!res.ok) throw new Error("sample_missing");
      const personFile = new File([await res.blob()], "sample-model.png", { type: "image/png" });
      const preset = PRESETS.find((p) => p.id === "sundress") ?? PRESETS[0];
      const hex = PRESET_COLOURS[preset.colourName] ?? preset.colourName;
      const garmentFile = await presetFile(preset, hex, preset.colourName);
      const personPic = await loadPicture(personFile, 1600);
      const p: SlotValue = { file: personFile, pic: personPic, url: URL.createObjectURL(personFile) };
      setPerson(p); setPersonErr(null);
      const garmentPic = await loadPicture(garmentFile, 1600);
      const g: SlotValue = { file: garmentFile, pic: garmentPic, url: URL.createObjectURL(garmentFile) };
      setGarment(g); setGarmentErr(null);
      setRun(null);
      setAppliedPreset(preset.id);
      setScale(100); setAlpha(100); setRotation(0); setFeather(30); setOffsetY(50); setHue(0); setScope("whole");
      setPresetCategory("dresses");
      sampleRun.current = true;
      await runSwap(p, g);
    } catch {
      if (!sampleRun.current) setPersonErr(s.toolSampleError);
    } finally {
      setSampleBusy(false);
    }
  };

  const start = async () => {
    if (!ready) { (!person ? personZone : garmentZone).current?.focus(); return; }
    sampleRun.current = false;
    await runSwap(person!, garment!);
  };

  const runSwap = async (p: SlotValue, g: SlotValue) => {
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
      setProgress(45); setStage("fit");
      await new Promise((r) => setTimeout(r, 30));
      if (!alive()) return;
      const res = makeRun(p, g, scale, alpha, hue, rotation, feather, offsetY, scope);
      setStage("blend");
      await new Promise((r) => setTimeout(r, 260));
      if (!alive()) return;
      setRun(res);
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
      try { setRun(makeRun(person, garment, scale, alpha, hue, rotation, feather, offsetY, scope)); } catch { /* keep the last result */ }
    }, 40);
    return () => window.clearTimeout(id);
  }, [scale, alpha, hue, rotation, feather, offsetY, scope]); // eslint-disable-line react-hooks/exhaustive-deps

  useEffect(() => { if (run && !working) resultRef.current?.scrollIntoView({ block: "nearest", behavior: "smooth" }); }, [Boolean(run && !working)]); // eslint-disable-line react-hooks/exhaustive-deps

  const download = () => {
    if (!run) return;
    track("export", { method: "download", lane: "device" });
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

  // Web Share with the finished PNG where the browser supports it; elsewhere a
  // copied link to the tool carries the lightweight attribution.
  const shareResult = async () => {
    if (!run) return;
    const shareUrl = `${window.location.origin}/`;
    try {
      const blob = await new Promise<Blob | null>((res) => run.out.toBlob(res, "image/png"));
      const file = blob ? new File([blob], "aiclothswap-result.png", { type: "image/png" }) : null;
      const nav = navigator as Navigator & { canShare?: (data: ShareData) => boolean };
      if (file && typeof nav.canShare === "function" && nav.canShare({ files: [file] })) {
        await navigator.share({ files: [file], title: s.toolLabel, text: fmt(s.toolShareText, { url: shareUrl }) });
      } else {
        await navigator.clipboard.writeText(shareUrl);
        setShareNote(s.toolShareCopied);
      }
      track("export", { method: "share", lane: "device" });
    } catch (err) {
      if ((err as DOMException)?.name === "AbortError") return;
      setShareNote(s.toolShareError);
    }
  };

  const startAgain = () => {
    token.current++;
    setRun(null); setPerson(null); setGarment(null);
    setPersonErr(null); setGarmentErr(null); setRunError(null); setShareNote(null);
    setAppliedPreset(null); setDescribe("");
    setScale(100); setAlpha(100); setRotation(0); setFeather(30); setOffsetY(50); setHue(0); setScope("whole");
    setSeam(50); setZoom(false);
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
  const described = describe.trim().length >= 2 ? matchPresets(describe) : null;
  const presetById = appliedPreset ? PRESETS.find((p) => p.id === appliedPreset) ?? null : null;
  const garmentRatio = garment ? garment.pic.height / garment.pic.width : 0;
  const typeHint = !garment ? ""
    : presetById?.category === "dresses" ? s.toolTypeHintFull
    : presetById ? s.toolTypeHintTop
    : garmentRatio >= 1.35 ? s.toolTypeHintFull
    : garmentRatio >= 0.75 ? s.toolTypeHintTop
    : s.toolTypeHintWide;
  return (
    <div className="acw-tool-root" data-capability="swap-in-browser" data-operation="swap" data-state={state} data-error={state === "error" ? (runError ? "provider_error" : "unsupported_format") : undefined}>
    <ToolFrame id="swap-tool" label={s.toolLabel} state={state} error={state === "error" ? (runError ? "provider_error" : "unsupported_format") : undefined}
      className="acw-tool"
      input={
        <div className="acw-inputs">
          <Slot id="acwPerson" target="acwPerson" title={s.toolPersonTitle} hint={s.toolPersonHint} value={person} error={personErr} strings={s}
            onFile={(f) => accept("person", f)} onClear={() => { setPerson(null); setPersonErr(null); setRun(null); }} />
          <Seam className="acw-seam" />
          <Slot id="acwGarment" target="acwGarment" title={s.toolGarmentTitle} hint={s.toolGarmentHint} value={garment} error={garmentErr} strings={s}
            onFile={(f) => { setAppliedPreset(null); accept("garment", f); }} onClear={() => { setGarment(null); setGarmentErr(null); setRun(null); setAppliedPreset(null); }} />
          {garment ? <p className="acw-type-hint" aria-live="polite">{typeHint}</p> : null}
          <details className="acw-presets">
            <summary>
              <span>{fmt(s.toolPresetsSummary, { count: PRESETS.length })}</span>
            </summary>
            <div className="acw-presets-body">
              <div className="acw-pills" role="group" aria-label={s.toolPresetsLabel}>
                {([["all", s.toolCatAll], ["tops", s.toolCatTops], ["dresses", s.toolCatDresses], ["outerwear", s.toolCatOuterwear]] as const).map(([key, label]) => (
                  <button key={key} type="button" className="acw-cat" aria-pressed={presetCategory === key} onClick={() => setPresetCategory(key)}>{label}</button>
                ))}
              </div>
              <div className="acw-chips">
                {PRESETS.filter((p) => presetCategory === "all" || p.category === presetCategory).map((p) => {
                  const hitColour = described?.presets.some((m) => m.id === p.id) ? described.colour : null;
                  const colour = hitColour ?? { name: p.colourName, hex: PRESET_COLOURS[p.colourName] ?? p.colourName };
                  return (
                    <button key={p.id} type="button" className="acw-chip" data-match={hitColour ? "" : undefined}
                      aria-pressed={appliedPreset === p.id} aria-busy={presetBusy || undefined}
                      disabled={presetBusy} onClick={() => applyPreset(p, colour)}>
                      <svg viewBox="0 0 100 120" aria-hidden="true" focusable="false">
                        <path d={p.body} fill={colour.hex} />
                        {p.details?.map((d, i) => <path key={i} d={d} fill="none" stroke="rgba(30,12,18,0.3)" strokeWidth={3} />)}
                      </svg>
                      <span className="acw-chip-label">{p.label}</span>
                    </button>
                  );
                })}
              </div>
              <div className="acw-describe">
                <label htmlFor="acwdescribe">{s.toolDescribeLabel}</label>
                <input id="acwdescribe" type="text" value={describe} placeholder={s.toolDescribePlaceholder} autoComplete="off" onChange={(e) => setDescribe(e.target.value)} />
                {described ? (
                  described.presets.length > 0 ? (
                    <p className="acw-describe-note" aria-live="polite">{fmt(s.toolDescribeMatches, { count: described.presets.length })}</p>
                  ) : (
                    <p className="acw-describe-note" aria-live="polite">
                      {fmt(s.toolDescribeNone, { query: describe.trim() })}{" "}
                      <a href={pricingHref}>{s.toolDescribeCloud}</a>
                    </p>
                  )
                ) : null}
              </div>
              <p className="acw-preset-note">{s.toolPresetOwn}</p>
              {appliedPreset && presetById ? <p className="acw-describe-note">{fmt(s.toolPresetApplied, { name: presetById.label })}</p> : null}
            </div>
          </details>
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
            <PrimaryAction className="acw-primary" data-tool-primary="true" data-tool-action="primary" onClick={start} aria-disabled={!ready} aria-busy={false}>
              {!ready ? s.toolPrimaryWaiting : run ? s.toolPrimaryAgain : s.toolPrimaryReady}
            </PrimaryAction>
           )}
           {!working ? (
             <p className="acw-consent">{s.toolConsent}</p>
           ) : null}
           {!working ? (
             <div className="acw-sample">
               <button type="button" className="acw-sample-btn" data-shipsite-sample onClick={loadSample} disabled={sampleBusy} aria-busy={sampleBusy || undefined}>
                 {sampleBusy ? s.toolSampleBusy : s.toolSampleTry}
               </button>
               <p className="acw-sample-note">{s.toolSampleNote}</p>
             </div>
           ) : null}
         </div>
      }
      result={run || personSrc ? (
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
                  <button type="button" className="acw-secondary" onClick={shareResult}>{s.toolShare}</button>
                  <button type="button" className="acw-secondary" onClick={() => setZoom((z) => !z)} aria-pressed={zoom}>{zoom ? s.toolZoomOut : s.toolZoomIn}</button>
                  <button type="button" className="acw-secondary" onClick={startAgain}>{s.toolStartAgain}</button>
                </div>
                {shareNote ? <p className="acw-share-note" aria-live="polite">{shareNote}</p> : null}
                <div className="acw-colours" role="group" aria-label={s.toolColourLabel}>
                  {[0, 90, 180, 270].map((deg) => (
                    <button key={deg} type="button" className="acw-swatch" aria-pressed={hue === deg}
                      aria-label={deg ? fmt(s.toolColourShift, { degrees: deg }) : s.toolColourOriginal}
                      style={{ background: deg ? `hsl(${(35 + deg) % 360} 70% 55%)` : "#FFFFFF" }}
                      onClick={() => setHue(deg)} />
                  ))}
                </div>
                <OfferCard
                  moment="result"
                  offer={{ id: "pack", tierId: "pack", button: s.toolResultButton, terms: s.toolResultTerms, href: "/api/pay/checkout?plan=pack" }}
                  title={s.toolResultTitle}
                  bullets={TIERS.find((t) => t.id === "pack")?.points ?? []}
                />
              </div>
            </div>
          ) : personSrc ? (
            <div className="acw-waiting" aria-live="polite">
              <div className="acw-solo"><img src={personSrc} alt={s.toolTagOriginal} /><span className="acw-tag original">{s.toolTagOriginal}</span></div>
              <p className="acw-note">{working ? s.toolResultWorking : s.toolResultIdle}</p>
            </div>
          ) : (
            <p className="acw-note acw-idle">{s.toolResultIdle}</p>
          )}
        </div>
      ) : null}
      options={
        <Fields>
          <Field label={s.toolScopeLabel} value={({ whole: s.toolScopeWhole, top: s.toolScopeTop, bottom: s.toolScopeBottom })[scope]}>
            <div className="acw-pills" role="group" aria-label={s.toolScopeLabel}>
              {([["whole", s.toolScopeWhole], ["top", s.toolScopeTop], ["bottom", s.toolScopeBottom]] as const).map(([key, label]) => (
                <button key={key} type="button" className="acw-cat" aria-pressed={scope === key} onClick={() => setScope(key)}>{label}</button>
              ))}
            </div>
          </Field>
          <Field label={s.toolScaleLabel} htmlFor="acwscale" value={fmt(s.toolPercent, { value: scale })}>
            <input id="acwscale" type="range" min={20} max={300} step={1} value={scale} onChange={(e) => setScale(Number(e.target.value))} />
          </Field>
          <Field label={s.toolAlphaLabel} htmlFor="acwalpha" value={fmt(s.toolPercent, { value: alpha })}>
            <input id="acwalpha" type="range" min={30} max={100} step={1} value={alpha} onChange={(e) => setAlpha(Number(e.target.value))} />
          </Field>
          <Field label={s.toolRotationLabel} htmlFor="acwrotation" value={fmt(s.toolDegrees, { value: rotation })}>
            <input id="acwrotation" type="range" min={-45} max={45} step={1} value={rotation} onChange={(e) => setRotation(Number(e.target.value))} />
          </Field>
          <Field label={s.toolFeatherLabel} htmlFor="acwfeather" value={fmt(s.toolPixels, { value: feather })}>
            <input id="acwfeather" type="range" min={5} max={120} step={1} value={feather} onChange={(e) => setFeather(Number(e.target.value))} />
          </Field>
          <Field label={s.toolOffsetLabel} htmlFor="acwoffset" value={fmt(s.toolPixels, { value: offsetY })}>
            <input id="acwoffset" type="range" min={20} max={90} step={1} value={offsetY} onChange={(e) => setOffsetY(Number(e.target.value))} />
          </Field>
        </Fields>
      }
      optionsLabel={s.toolOptionsLabel}
    />
    </div>
  );
}
