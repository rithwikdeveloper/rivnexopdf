import { createFileRoute } from "@tanstack/react-router";
import { ContentPage } from "@/components/content-page";
import { useSite } from "@/lib/site-query";
import { Accordion, AccordionContent, AccordionItem, AccordionTrigger } from "@/components/ui/accordion";

export const Route = createFileRoute("/faq")({
  head: () => ({
    meta: [
      { title: "FAQ — RIVNEXO PDF" },
      { name: "description", content: "Answers to common questions about RIVNEXO PDF's free tools." },
      { property: "og:title", content: "FAQ — RIVNEXO PDF" },
      { property: "og:description", content: "Answers to common questions about RIVNEXO PDF's free tools." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: () => {
    const { site, faqs } = useSite();
    return (
      <ContentPage title={site.nav.faq}>
        {faqs.length === 0 ? (
          <p className="text-muted-foreground">No questions have been added yet.</p>
        ) : (
          <Accordion type="single" collapsible className="paper px-5">
            {faqs.map((f) => (
              <AccordionItem key={f.id} value={f.id}>
                <AccordionTrigger className="text-left">{f.question}</AccordionTrigger>
                <AccordionContent className="whitespace-pre-line">{f.answer}</AccordionContent>
              </AccordionItem>
            ))}
          </Accordion>
        )}
      </ContentPage>
    );
  },
});
