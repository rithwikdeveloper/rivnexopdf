import { createFileRoute } from "@tanstack/react-router";
import { ContentPage } from "@/components/content-page";
import { PlainText } from "@/components/site-chrome";
import { useSite } from "@/lib/site-query";

export const Route = createFileRoute("/about")({
  head: () => ({
    meta: [
      { title: "About — RIVNEXO PDF" },
      { name: "description", content: "About RIVNEXO PDF, the free browser-based PDF toolkit." },
      { property: "og:title", content: "About — RIVNEXO PDF" },
      { property: "og:description", content: "About RIVNEXO PDF, the free browser-based PDF toolkit." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => {
    const { site } = useSite();
    return (
      <ContentPage title={site.nav.about}>
        <PlainText text={site.about} empty="About information hasn't been added yet." />
      </ContentPage>
    );
  },
});
