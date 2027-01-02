import Link from "next/link";
import { Container, Section, Points } from "@/components/Layout";
import { Faq, BackToTool, paras } from "@/components/site/primitives";
import { md } from "@/components/site/copy";
import { Seam } from "./PolicyDocument";
import { SiteShell } from "@/components/site/SiteChrome";
import { uiStringsFor, type UiStrings } from "@/lib/ui-strings";
import type { PageContent, PageSection } from "@/lib/content";
import type { SiteConfig } from "@/lib/site-config";

const byId = (sections: PageSection[], id: string) => sections.find((sec) => sec.id === id);

/** The guide's own photo: the pose the copy teaches, with its Pexels credit, in a quiet frame. */
function TipsFigure({ s }: { s: UiStrings }) {
  return (
    <figure className="acw-photo-figure acw-guide-figure">
      <picture>
        <source type="image/avif" srcSet="/images/derived/photo-tips-standing-light.w480.avif" />
        <source type="image/webp" srcSet="/images/derived/photo-tips-standing-light.w480.webp" />
        <img src="/images/photo-tips-standing-light.png" alt={s.photoTipsAlt} width={867} height={1300} loading="lazy" decoding="async" />
      </picture>
      <figcaption>
        {s.photoTipsCaption}{" "}
        <a href="https://www.pexels.com/photo/silhouette-of-man-standing-near-fence-4368613/">{s.photoTipsCredit}</a>
      </figcaption>
    </figure>
  );
}

/** The step-by-step guide: one answer, the numbered run, the photo that fits, the limits, then the questions. */
export default function HowToSwapClothesAiPage({ content, config }: { content: PageContent; config: SiteConfig }) {
  const s = uiStringsFor(config.language);
  const sections = content.sections ?? [];
  const answer = byId(sections, "answer");
  const steps = byId(sections, "steps");
  const tips = byId(sections, "photo-tips");
  const limits = byId(sections, "limits");
  return (
    <SiteShell config={config} strings={s}>
      <Container className="acw-page-head">
        <h1>{content.h1}</h1>
        {content.heroText ? paras(content.heroText) : null}
        <p className="acw-guide-head-action">
          <Link className="acw-button acw-button-lg" href="/#tool">{s.chromeTry}</Link>
        </p>
        <Seam />
      </Container>
      {answer ? (
        <Section id={answer.id} title={answer.title}>
          {paras(answer.body)}
        </Section>
      ) : null}
      {steps ? (
        <Section id={steps.id} title={steps.title} lead={steps.body}>
          <ol className="acw-guide-steps">
            {(steps.steps ?? []).map((st) => (
              <li key={st.title}>
                <h3>{st.title.replace(/^\s*\d+\s*[.)]\s*/, "")}</h3>
                <p>{md(st.body)}</p>
              </li>
            ))}
          </ol>
        </Section>
      ) : null}
      {tips ? (
        <Section id={tips.id} title={tips.title} lead={tips.body} aside={<TipsFigure s={s} />}>
          <Points items={(tips.items ?? []).map((it) => ({ title: it.title, text: md(it.body) }))} />
        </Section>
      ) : null}
      {limits ? (
        <Section id={limits.id} title={limits.title} lead={limits.body}>
          <Points items={(limits.items ?? []).map((it) => ({ title: it.title, text: md(it.body) }))} />
        </Section>
      ) : null}
      <Faq id="questions" title={s.homeFaqTitle} items={content.faq ?? []} />
      <BackToTool s={s} />
    </SiteShell>
  );
}
