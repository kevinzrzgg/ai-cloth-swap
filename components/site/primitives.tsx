import Link from "next/link";
import type { ReactNode } from "react";
import { Section, Closing } from "@/components/Layout";
import { md } from "@/components/site/copy";
import type { UiStrings } from "@/lib/ui-strings";

export type Item = { title: string; body: string };
export type Sec = { id: string; title: string; body: string; items?: Item[]; steps?: Item[]; table?: { columns?: string[]; rows?: string[][] } };
export type FAQ = { question: string; answer: string };

/** The approved copy's paragraphs, one <p> per blank-line-separated block. */
export function paras(text: string): ReactNode[] {
  return text.split(/\n\s*\n/).filter(Boolean).map((p, i) => <p key={i}>{md(p)}</p>);
}

/** Questions as disclosed answers, one style for the whole site. */
export function Faq({ items, title, id = "faq" }: { items: FAQ[]; title: string; id?: string }) {
  if (!items.length) return null;
  return (
    <Section id={id} title={title} className="acw-faq">
      {items.map((f) => (
        <details key={f.question}>
          <summary>{f.question}</summary>
          <p>{md(f.answer)}</p>
        </details>
      ))}
    </Section>
  );
}

/** The page's last block: back to the tool, by its own verb. */
export function BackToTool({ s, id = "back-to-tool" }: { s: UiStrings; id?: string }) {
  return (
    <Closing id={id} title={s.legalBackTitle} line={s.legalBackLine}
      action={<Link className="acw-button acw-button-lg" href="/#tool">{s.legalBackAction}</Link>} />
  );
}

/** A content table, framed by the kit so a phone scrolls it. */
export function DataTable({ columns = [], rows = [], caption }: { columns?: string[]; rows?: string[][]; caption: string }) {
  if (!rows.length) return null;
  return (
    <div className="acw-table-wrap"><table className="acw-table">
      <caption>{caption}</caption>
      {columns.length ? <thead><tr>{columns.map((c) => <th key={c} scope="col">{c}</th>)}</tr></thead> : null}
      <tbody>
        {rows.map((r, i) => (
          <tr key={i}>
            {r.map((cell, j) => (j === 0 ? <th key={j} scope="row">{md(cell)}</th> : <td key={j}>{md(cell)}</td>))}
          </tr>
        ))}
      </tbody>
    </table></div>
  );
}
