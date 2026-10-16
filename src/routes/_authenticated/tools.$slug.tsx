import { createFileRoute } from "@tanstack/react-router";
import { useSite } from "@/lib/site-query";

export const Route = createFileRoute("/_authenticated/tools/$slug")({
  head: () => ({
    meta: [
      { title: "PDF tool — RIVNEXO PDF" },
      { name: "description", content: "Free browser-based PDF tool." },
      { property: "og:title", content: "PDF tool — RIVNEXO PDF" },
      { property: "og:description", content: "Free browser-based PDF tool." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ToolPage,
});

function ToolPage() {
  const { slug } = Route.useParams();
  const { tools } = useSite();
  const tool = tools.find((t) => t.slug === slug);
  if (!tool) return <div className="mx-auto max-w-3xl px-4 py-16">Tool not found.</div>;
  return (
    <div className="mx-auto max-w-3xl px-4 py-16">
      <h1 className="mb-3 text-4xl font-extrabold">{tool.name}</h1>
      <p className="mb-6 text-muted-foreground">{tool.description}</p>
      <div className="paper p-5 text-sm">
        {tool.enabled ? "This tool isn't finished yet and will be available soon." : tool.maintenance_message ?? "This tool is currently unavailable."}
      </div>
    </div>
  );
}
