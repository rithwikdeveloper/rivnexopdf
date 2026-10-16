import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowRight, Lock } from "lucide-react";
import { useSite } from "@/lib/site-query";

export const Route = createFileRoute("/")({
  head: () => ({
    meta: [
      { title: "RIVNEXO PDF — Free online PDF tools" },
      { name: "description", content: "Merge, split, compress, rotate, watermark and convert PDFs for free, right in your browser." },
      { property: "og:title", content: "RIVNEXO PDF — Free online PDF tools" },
      { property: "og:description", content: "Merge, split, compress, rotate, watermark and convert PDFs for free, right in your browser." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary_large_image" },
    ],
  }),
  component: Index,
});

function Index() {
  const { site, tools } = useSite();
  const categories = [...new Set(tools.map((t) => t.category))];
  return (
    <div>
      <section className="mx-auto max-w-6xl px-4 pb-10 pt-14 md:pt-24">
        <p className="mb-4 inline-flex items-center gap-2 rounded-full border px-3 py-1 text-xs font-medium text-muted-foreground">
          <Lock className="h-3 w-3" /> Processed in your browser · 100% free
        </p>
        <h1 className="max-w-3xl text-4xl font-extrabold leading-[1.05] md:text-7xl">{site.heroTitle}</h1>
        {site.heroSubtitle && <p className="mt-5 max-w-2xl text-lg text-muted-foreground">{site.heroSubtitle}</p>}
      </section>
      {site.maintenanceMode && (
        <div className="mx-auto mb-8 max-w-6xl px-4">
          <div className="rounded-lg border border-warning bg-warning/10 p-4 text-sm">{site.maintenanceMessage}</div>
        </div>
      )}
      <section className="mx-auto max-w-6xl space-y-10 px-4 pb-20">
        {tools.length === 0 && <p className="text-muted-foreground">No tools are available right now.</p>}
        {categories.map((cat) => (
          <div key={cat}>
            <h2 className="mb-4 text-sm font-semibold uppercase tracking-widest text-muted-foreground">{cat}</h2>
            <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-3">
              {tools
                .filter((t) => t.category === cat)
                .map((t) => (
                  <Link
                    key={t.slug}
                    to="/tools/$slug"
                    params={{ slug: t.slug }}
                    className="paper group flex flex-col gap-2 p-5 transition hover:-translate-y-0.5"
                  >
                    <div className="flex items-center justify-between">
                      <h3 className="text-xl font-bold">{t.name}</h3>
                      {t.enabled ? (
                        <ArrowRight className="h-4 w-4 text-primary transition group-hover:translate-x-1" />
                      ) : (
                        <span className="rounded bg-muted px-2 py-0.5 text-xs text-muted-foreground">Unavailable</span>
                      )}
                    </div>
                    <p className="text-sm text-muted-foreground">{t.description}</p>
                  </Link>
                ))}
            </div>
          </div>
        ))}
      </section>
    </div>
  );
}
