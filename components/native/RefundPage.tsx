import Link from "next/link";
import { Container, Section, Closing } from "@/components/Layout";
import { SiteShell } from "@/components/site/SiteChrome";
import { uiStringsFor } from "@/lib/ui-strings";
import type { SiteConfig } from "@/lib/site-config";
import type { PageContent } from "@/lib/content";
import { md } from "@/components/site/copy";
import { DataTable, paras } from "@/components/site/primitives";

const ROWS = [
  ["Pro (monthly)", "14 days", "Only if no cloud result of the period is used"],
  ["Pro (yearly)", "14 days", "Only if no cloud result of the period is used"],
  ["Studio (monthly)", "14 days", "Only if no cloud result of the period is used"],
  ["Studio (yearly)", "14 days", "Only if no cloud result of the period is used"],
  ["Credit pack", "14 days", "Only while all 5 results are unused"],
  ["Free tool", "Nothing to refund", "It costs nothing"],
];

export default function RefundPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const s = uiStringsFor(config.language);
  const sections = content.sections ?? [];
  return (
    <SiteShell config={config} strings={s}>
      <Container className="acw-page-head">
        <h1>{content.h1}</h1>
        <p>{md(content.heroText)}</p>
      </Container>
      <Section id="refund-windows" title="The refund window at a glance">
        <DataTable caption="Refund windows by plan" columns={["Plan", "Window", "Condition"]} rows={ROWS} />
      </Section>
      {sections.map((sec, i) => (
        <Section key={sec.id} id={sec.id} title={sec.title} band={sec.id === "how-to-ask"}>
          {paras(sec.body)}
          {sec.items?.length ? (
            <dl className="acw-dl">
              {sec.items.map((it) => <div key={it.title}><dt>{it.title}</dt><dd>{md(it.body)}</dd></div>)}
            </dl>
          ) : null}
          {sec.id === "how-to-ask" ? <Link className="acw-button" href="/contact/">{s.contactSend}</Link> : null}
        </Section>
      ))}
      <Closing id="back-to-tool" title={s.legalBackTitle} line={s.legalBackLine}
        action={<Link className="acw-button acw-button-lg" href="/#tool">{s.legalBackAction}</Link>} />
    </SiteShell>
  );
}
