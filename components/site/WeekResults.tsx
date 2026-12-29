"use client";
// Trust beside the pricing offer (owner request: put a clear refund and cancel line
// beside the offer, and show the last 7 days' real results). The count comes from the
// Worker's /api/_site/stats/weekly, which counts the tool's own task_complete events in
// D1 — never a fixed or invented number, and a zero count is never shown (a number is
// proof only when one exists). The refund sentence restates the refund page's own rules;
// it promises nothing beyond them.
import { useEffect, useState } from "react";
import Link from "next/link";

export default function WeekResults() {
  const [results, setResults] = useState<number | null>(null);
  const [days, setDays] = useState(7);
  useEffect(() => {
    let alive = true;
    fetch("/api/_site/stats/weekly")
      .then((r) => (r.ok ? r.json() : null))
      .then((d) => {
        if (!alive || !d) return;
        if (typeof d.results === "number") setResults(d.results);
        if (typeof d.windowDays === "number") setDays(d.windowDays);
      })
      .catch(() => {});
    return () => {
      alive = false;
    };
  }, []);
  return (
    <div className="acw-week-trust">
      {results !== null && results > 0 ? (
        <p className="acw-week-count">
          {results === 1 ? "1 swap" : `${results} swaps`} finished here in the last {days} days — every one from the same free tool.
        </p>
      ) : null}
      <p className="acw-week-refund">
        Refund and cancel, plainly: a plan is refundable within 14 days while its cloud results are unused, a credit pack while all 50 of its results are unused. Cancel anytime — cancelling stops the next charge. <Link href="/refund/">How to ask</Link>.
      </p>
    </div>
  );
}
