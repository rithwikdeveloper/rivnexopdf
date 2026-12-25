import { createServerFn } from "@tanstack/react-start";
import { createClient } from "@supabase/supabase-js";
import type { Database } from "@/integrations/supabase/types";
import { mergeSite } from "./site-schema";

export const getPublicSite = createServerFn({ method: "GET" }).handler(async () => {
  const key = process.env["SUPABASE_PUBLISHABLE_KEY"]!;
  const sb = createClient<Database>(process.env["SUPABASE_URL"]!, key, {
    auth: { storage: undefined, persistSession: false, autoRefreshToken: false },
    global: {
      fetch: (input, init) => {
        const h = new Headers(init?.headers);
        if (key.startsWith("sb_") && h.get("Authorization") === `Bearer ${key}`) h.delete("Authorization");
        h.set("apikey", key);
        return fetch(input, { ...init, headers: h });
      },
    },
  });
  const [s, t, f] = await Promise.all([
    sb.from("site_settings").select("value").eq("key", "site").maybeSingle(),
    sb.from("pdf_tools").select("slug,name,description,category,sort_order,enabled,maintenance_message").order("sort_order"),
    sb.from("faqs").select("id,question,answer,sort_order").order("sort_order"),
  ]);
  if (s.error || f.error) {
    console.error("site load failed", s.error ?? f.error);
    throw new Error("Could not load website content");
  }
  if (t.error) console.error("PDF tools load failed; using the built-in catalog", t.error);
  const tools = [...(t.data ?? [])];
  const fallbackTools = [
    { slug: "merge", name: "Merge PDF", description: "Combine several PDFs into one file.", category: "Organize", sort_order: 1 },
    { slug: "split", name: "Split PDF", description: "Extract a page range into a new PDF.", category: "Organize", sort_order: 2 },
    { slug: "delete-pages", name: "Delete Pages", description: "Remove selected pages from a PDF.", category: "Organize", sort_order: 3 },
    { slug: "rotate", name: "Rotate PDF", description: "Rotate all pages of a PDF.", category: "Organize", sort_order: 4 },
    { slug: "compress", name: "Compress PDF", description: "Re-save a PDF with a compact structure.", category: "Optimize", sort_order: 5 },
    { slug: "image-to-pdf", name: "Image to PDF", description: "Turn JPG or PNG images into a PDF.", category: "Convert", sort_order: 6 },
    { slug: "pdf-to-image", name: "PDF to Image", description: "Export each page as a PNG image.", category: "Convert", sort_order: 7 },
    { slug: "watermark", name: "Watermark", description: "Stamp text across every page.", category: "Edit", sort_order: 8 },
    { slug: "page-numbers", name: "Page Numbers", description: "Add page numbers to every page.", category: "Edit", sort_order: 9 },
    { slug: "edit", name: "Edit PDF", description: "Edit existing text in a PDF in your browser.", category: "Edit", sort_order: 10 },
    { slug: "ocr", name: "OCR PDF", description: "Make scanned PDFs searchable with browser-based English OCR.", category: "Convert", sort_order: 11 },
    { slug: "viewer", name: "PDF Viewer", description: "Read a PDF page by page in your browser.", category: "View", sort_order: 12 },
  ];
  for (const fallback of fallbackTools) {
    if (!tools.some((tool) => tool.slug === fallback.slug)) {
      tools.push({ ...fallback, enabled: true, maintenance_message: null });
    }
  }
  tools.sort((left, right) => left.sort_order - right.sort_order);
  return { site: mergeSite(s.data?.value), tools, faqs: f.data ?? [] };
});
