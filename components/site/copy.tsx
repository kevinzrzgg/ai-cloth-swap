import Link from "next/link";
import type { ReactNode } from "react";

/** Inline markdown from the approved copy: [label](href) and **bold**. */
export function md(text: string): ReactNode[] {
  const parts = text.split(/(\[[^\]]+\]\([^)]+\)|\*\*[^*]+\*\*)/g);
  return parts.map((p, i) => {
    const link = p.match(/^\[([^\]]+)\]\(([^)]+)\)$/);
    if (link) return <Link key={i} href={link[2]}>{link[1]}</Link>;
    const b = p.match(/^\*\*([^*]+)\*\*$/);
    if (b) return <strong key={i}>{b[1]}</strong>;
    return p;
  });
}

export const firstSentence = (text: string) => text.split(/(?<=\.)\s+/)[0] ?? text;
