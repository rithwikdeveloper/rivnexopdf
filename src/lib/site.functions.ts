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
  if (s.error || t.error || f.error) {
    console.error("site load failed", s.error ?? t.error ?? f.error);
    throw new Error("Could not load website content");
  }
  const tools = [...(t.data ?? [])];
  if (!tools.some((tool) => tool.slug === "edit")) {
    tools.push({
      slug: "edit",
      name: "Edit PDF",
      description: "Add text to a selected page of a PDF in your browser.",
      category: "Edit",
      sort_order: 10,
      enabled: true,
      maintenance_message: null,
    });
  }
  if (!tools.some((tool) => tool.slug === "ocr")) {
    tools.push({
      slug: "ocr",
      name: "OCR PDF",
      description: "Make scanned PDFs searchable with browser-based English OCR.",
      category: "Convert",
      sort_order: 11,
      enabled: true,
      maintenance_message: null,
    });
  }
  tools.sort((left, right) => left.sort_order - right.sort_order);
  return { site: mergeSite(s.data?.value), tools, faqs: f.data ?? [] };
});
