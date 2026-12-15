"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { useEffect, useState, type ReactNode } from "react";
import type { SiteConfig } from "@/lib/site-config";
import type { UiStrings } from "@/lib/ui-strings";
import { Header, Footer } from "@/components/Layout";
import { uiStringsFor } from "@/lib/ui-strings";
import { AccountArea } from "@/components/AccountArea";
import { TIERS } from "@/lib/pricing-tiers";

type Props = { config: SiteConfig; strings: UiStrings; children: ReactNode };

/** The brand mark and name: the way home. */
function Brand({ config }: { config: SiteConfig }) {
  return (
    <Link className="ss-brand acw-brand" href="/" aria-label={config.brandName}>
      {config.brandLogo ? <img src={config.brandLogo} alt="" width="28" height="28" /> : null}
      <span>{config.brandName}</span>
    </Link>
  );
}

export function SiteHeader({ config, strings, currentPath }: { config: SiteConfig; strings: UiStrings; currentPath?: string }) {
  const pathname = currentPath ?? usePathname();
  const [open, setOpen] = useState(false);
  const path = (pathname ?? "/").replace(/\/+$/, "") || "/";
  const links = config.nav.filter((n) => n.href !== "/").map((n) => {
    const target = n.href.replace(/\/+$/, "") || "/";
    const current = path === target;
    return (
      <Link key={n.href} href={n.href} className="ss-nav-link" aria-current={current ? "page" : undefined}>{n.label}</Link>
    );
  });
  // The phone menu closes when a link is followed.
  useEffect(() => { setOpen(false); }, [pathname]);
  const planName = (planId: string) =>
    TIERS.find((t) => t.id === planId)?.name ?? (planId === "free" ? "Free" : planId.charAt(0).toUpperCase() + planId.slice(1));
  return (
    <Header className="acw-header" brand={<Brand config={config} />} links={links} menuLabel={strings.chromeMenu}
      actions={
        <>
          {/* Sign in with Google / the account menu, from /api/auth/me and /api/auth/config. */}
          <AccountArea planName={planName} />
          <Link className="acw-header-cta" href="/#tool">{strings.chromeTry}</Link>
        </>
      } />
  );
}

export function SiteFooter({ config, strings }: { config: SiteConfig; strings: UiStrings }) {
  return (
    <Footer className="acw-footer" smallprint={
      <>
        <span>© {new Date().getFullYear()} {config.brandName}</span>
        <span>{config.footerNote}</span>
        {config.contactEmail ? <a href={`mailto:${config.contactEmail}`}>{config.contactEmail}</a> : null}
        {!config.publicSalesAllowed ? <a href="https://shipsite.ai" rel="noopener">{strings.chromeMadeWith}</a> : null}
      </>
    }>
      {(config.footerGroups ?? []).map((g) => (
        <div className="acw-footer-col" key={g.title}>
          <h2>{g.title}</h2>
          <ul>{g.links.map((l) => <li key={l.href}><Link href={l.href}>{l.label}</Link></li>)}</ul>
        </div>
      ))}
      <div className="acw-footer-col acw-footer-pitch">
        <p>{strings.footerPitch}</p>
      </div>
    </Footer>
  );
}

/** Every page: skip link, header, the page's own body, footer. */
export function SiteShell({ config, strings, children }: Props) {
  return (
    <>
      <a className="skip-link" href="#main">{strings.chromeSkip}</a>
      <SiteHeader config={config} strings={strings} />
      <main id="main">{children}</main>
      <SiteFooter config={config} strings={strings} />
    </>
  );
}

/** The brand mark alone, for a page's own use. */
export function Mark({ config }: { config: SiteConfig }) {
  return <Brand config={config} />;
}
