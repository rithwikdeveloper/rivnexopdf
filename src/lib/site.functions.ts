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
    { slug: "pdf-to-word", name: "PDF to Word", description: "Convert PDF content into an editable Word document.", category: "Convert", sort_order: 13, enabled: false, maintenance_message: "PDF to Word conversion is coming soon." },
    { slug: "pdf-to-powerpoint", name: "PDF to PowerPoint", description: "Convert PDF pages into PowerPoint slides.", category: "Convert", sort_order: 14, enabled: false, maintenance_message: "PDF to PowerPoint conversion is coming soon." },
    { slug: "pdf-to-excel", name: "PDF to Excel", description: "Extract PDF content into an Excel workbook.", category: "Convert", sort_order: 15, enabled: false, maintenance_message: "PDF to Excel conversion is coming soon." },
    { slug: "word-to-pdf", name: "Word to PDF", description: "Convert Word documents into PDF files.", category: "Convert", sort_order: 16, enabled: false, maintenance_message: "Word to PDF conversion is coming soon." },
    { slug: "powerpoint-to-pdf", name: "PowerPoint to PDF", description: "Convert PowerPoint presentations into PDF files.", category: "Convert", sort_order: 17, enabled: false, maintenance_message: "PowerPoint to PDF conversion is coming soon." },
    { slug: "excel-to-pdf", name: "Excel to PDF", description: "Convert Excel workbooks into PDF files.", category: "Convert", sort_order: 18, enabled: false, maintenance_message: "Excel to PDF conversion is coming soon." },
    { slug: "jpg-to-pdf", name: "JPG to PDF", description: "Turn JPG images into a PDF file.", category: "Convert", sort_order: 19, enabled: true, maintenance_message: null },
    { slug: "html-to-pdf", name: "HTML to PDF", description: "Convert an HTML document into a PDF file.", category: "Convert", sort_order: 20, enabled: false, maintenance_message: "HTML to PDF conversion is coming soon." },
    { slug: "unlock-pdf", name: "Unlock PDF", description: "Remove a password from a PDF you are authorized to use.", category: "Security", sort_order: 21, enabled: false, maintenance_message: "PDF unlocking is coming soon." },
    { slug: "protect-pdf", name: "Protect PDF", description: "Protect a PDF with a password.", category: "Security", sort_order: 22, enabled: false, maintenance_message: "PDF password protection is coming soon." },
    { slug: "crop-pdf", name: "Crop PDF", description: "Crop PDF page margins and visible content.", category: "Edit", sort_order: 23, enabled: false, maintenance_message: "PDF cropping is coming soon." },
    { slug: "translate-pdf", name: "Translate PDF", description: "Translate PDF text into another language.", category: "Convert", sort_order: 24, enabled: false, maintenance_message: "PDF translation is coming soon." },
    { slug: "sign-pdf", name: "Sign PDF", description: "Add a signature to a PDF document.", category: "Edit", sort_order: 25, enabled: false, maintenance_message: "PDF signing is coming soon." },
  ];
  for (const fallback of fallbackTools) {
    if (!tools.some((tool) => tool.slug === fallback.slug)) {
      tools.push({ ...fallback, enabled: fallback.enabled ?? true, maintenance_message: fallback.maintenance_message ?? null });
    }
  }
  tools.sort((left, right) => left.sort_order - right.sort_order);
  return { site: mergeSite(s.data?.value), tools, faqs: f.data ?? [] };
});
