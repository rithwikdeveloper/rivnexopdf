import { createFileRoute } from "@tanstack/react-router";
import { ContentPage } from "@/components/content-page";
import { PlainText } from "@/components/site-chrome";
import { useSite } from "@/lib/site-query";

export const Route = createFileRoute("/contact")({
  head: () => ({
    meta: [
      { title: "Contact & help — RIVNEXO PDF" },
      { name: "description", content: "Get help with RIVNEXO PDF tools and contact support." },
      { property: "og:title", content: "Contact & help — RIVNEXO PDF" },
      { property: "og:description", content: "Get help with RIVNEXO PDF tools and contact support." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => {
    const { site } = useSite();
    const contactEmail = site.contactEmail || "rivnexo.app@gmail.com";
    return (
      <ContentPage title={site.nav.contact}>
        <PlainText text={site.contactText} empty="Contact details haven't been added yet." />
        {contactEmail && (
          <p>
            Email: <a className="font-medium text-primary underline" href={`mailto:${contactEmail}`}>{contactEmail}</a>
          </p>
        )}
        {site.helpText && (
          <div className="paper p-5">
            <h2 className="mb-2 text-xl font-bold">Help</h2>
            <PlainText text={site.helpText} />
          </div>
        )}
      </ContentPage>
    );
  },
});
