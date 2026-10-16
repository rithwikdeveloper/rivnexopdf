import { Link } from "@tanstack/react-router";
import { useState } from "react";
import { Menu, X, FileText } from "lucide-react";
import { useSite } from "@/lib/site-query";
import { useSession } from "@/hooks/use-session";
import { Button } from "@/components/ui/button";

export function Brand() {
  const { site } = useSite();
  return (
    <Link to="/" className="flex items-center gap-2 font-display text-lg font-extrabold">
      {site.logoUrl ? (
        <img src={site.logoUrl} alt="" className="h-8 w-8 rounded object-contain" referrerPolicy="no-referrer" />
      ) : (
        <span className="grid h-8 w-8 place-items-center rounded-md bg-primary text-primary-foreground">
          <FileText className="h-4 w-4" />
        </span>
      )}
      <span>{site.siteName}</span>
    </Link>
  );
}

export function Announcement() {
  const { site } = useSite();
  if (!site.announcementEnabled || !site.announcementText) return null;
  return <div className="bg-ink px-4 py-2 text-center text-sm text-ink-foreground">{site.announcementText}</div>;
}

export function SiteHeader() {
  const { site } = useSite();
  const { session } = useSession();
  const [open, setOpen] = useState(false);
  const links = [
    { to: "/", label: site.nav.home },
    { to: "/about", label: site.nav.about },
    { to: "/faq", label: site.nav.faq },
    { to: "/contact", label: site.nav.contact },
  ] as const;
  return (
    <header className="sticky top-0 z-30 border-b bg-background/90 backdrop-blur">
      <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4">
        <Brand />
        <nav className="hidden items-center gap-6 text-sm md:flex">
          {links.map((l) => (
            <Link key={l.to} to={l.to} className="text-muted-foreground hover:text-foreground" activeProps={{ className: "text-foreground font-medium" }} activeOptions={{ exact: true }}>
              {l.label}
            </Link>
          ))}
          {session ? (
            <Button asChild size="sm" variant="outline"><Link to="/account">Account</Link></Button>
          ) : (
            <Button asChild size="sm"><Link to="/auth">Sign in</Link></Button>
          )}
        </nav>
        <button className="md:hidden" aria-label="Menu" onClick={() => setOpen(!open)}>
          {open ? <X /> : <Menu />}
        </button>
      </div>
      {open && (
        <nav className="flex flex-col gap-1 border-t px-4 py-3 md:hidden" onClick={() => setOpen(false)}>
          {links.map((l) => (
            <Link key={l.to} to={l.to} className="rounded px-2 py-2 hover:bg-muted">{l.label}</Link>
          ))}
          {session ? (
            <Link to="/account" className="rounded px-2 py-2 font-medium hover:bg-muted">Account</Link>
          ) : (
            <Link to="/auth" className="rounded px-2 py-2 font-medium text-primary hover:bg-muted">Sign in</Link>
          )}
        </nav>
      )}
    </header>
  );
}

export function SiteFooter() {
  const { site } = useSite();
  return (
    <footer className="border-t">
      <div className="mx-auto flex max-w-6xl flex-col gap-3 px-4 py-8 text-sm text-muted-foreground md:flex-row md:items-center md:justify-between">
        <p>{site.footerText}</p>
        <div className="flex flex-wrap gap-4">
          {site.footerLinks.map((l, i) =>
            l.url.startsWith("/") ? (
              <a key={i} href={l.url} className="hover:text-foreground">{l.label}</a>
            ) : (
              <a key={i} href={l.url} target="_blank" rel="noopener noreferrer nofollow" className="hover:text-foreground">{l.label}</a>
            ),
          )}
        </div>
      </div>
    </footer>
  );
}

/** Renders admin-edited text safely: plain text only, line breaks preserved, never HTML. */
export function PlainText({ text, empty }: { text: string; empty?: string }) {
  if (!text) return <p className="text-muted-foreground">{empty ?? "Nothing here yet."}</p>;
  return <div className="whitespace-pre-line leading-relaxed">{text}</div>;
}
