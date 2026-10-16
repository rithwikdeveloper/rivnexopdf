import { createFileRoute } from "@tanstack/react-router";
import { ContentPage } from "@/components/content-page";
import { PlainText } from "@/components/site-chrome";
import { useSite } from "@/lib/site-query";

export const Route = createFileRoute("/privacy")({
  head: () => ({
    meta: [
      { title: "Privacy policy — RIVNEXO PDF" },
      { name: "description", content: "How RIVNEXO PDF handles your data and files." },
      { property: "og:title", content: "Privacy policy — RIVNEXO PDF" },
      { property: "og:description", content: "How RIVNEXO PDF handles your data and files." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => {
    const { site } = useSite();
    return (
      <ContentPage title="Privacy policy">
        <PlainText text={site.privacy} empty="The privacy policy hasn't been published yet." />
      </ContentPage>
    );
  },
});
