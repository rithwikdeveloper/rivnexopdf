import { z } from "zod";

// Only http(s), mailto and same-site paths are allowed for links (blocks javascript: etc.).
export const safeUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^(https?:\/\/|mailto:|\/(?!\/))/i.test(v), "Link must start with https://, mailto: or /");

const text = (max: number) => z.string().trim().max(max);

export const siteSchema = z.object({
  siteName: text(60).min(1, "Website name is required"),
  logoUrl: z
    .string()
    .trim()
    .max(500)
    .refine((v) => v === "" || /^https:\/\//i.test(v), "Logo must be an https:// image link"),
  primaryColor: z
    .string()
    .trim()
    .refine((v) => v === "" || /^#[0-9a-fA-F]{6}$/.test(v), "Use a colour like #D9452B"),
  theme: z.enum(["light", "dark"]),
  heroTitle: text(120).min(1, "Heading is required"),
  heroSubtitle: text(300),
  nav: z.object({
    home: text(30).min(1),
    about: text(30).min(1),
    faq: text(30).min(1),
    contact: text(30).min(1),
  }),
  footerText: text(300),
  footerLinks: z.array(z.object({ label: text(40).min(1, "Label required"), url: safeUrl })).max(10),
  about: text(5000),
  contactEmail: z.union([z.literal(""), z.string().trim().email("Enter a valid email")]),
  contactText: text(2000),
  helpText: text(2000),
  privacy: text(20000),
  terms: text(20000),
  maintenanceMode: z.boolean(),
  maintenanceMessage: text(300),
  announcementEnabled: z.boolean(),
  announcementText: text(200),
  googleLogin: z.boolean(),
});

export type Site = z.infer<typeof siteSchema>;

export const defaultSite: Site = {
  siteName: "RIVNEXO PDF",
  logoUrl: "",
  primaryColor: "",
  theme: "light",
  heroTitle: "Every PDF tool you need. Free.",
  heroSubtitle: "Merge, split, compress, convert and edit PDFs right in your browser. Your files never leave your device.",
  nav: { home: "Tools", about: "About", faq: "FAQ", contact: "Contact" },
  footerText: "Free PDF tools for everyone. Files are processed in your browser.",
  footerLinks: [
    { label: "Privacy", url: "/privacy" },
    { label: "Terms", url: "/terms" },
  ],
  about: "",
  contactEmail: "",
  contactText: "",
  helpText: "",
  privacy: "",
  terms: "",
  maintenanceMode: false,
  maintenanceMessage: "We're doing some maintenance. Please check back soon.",
  announcementEnabled: false,
  announcementText: "",
  googleLogin: false,
};

export function mergeSite(value: unknown): Site {
  const v = (value && typeof value === "object" ? value : {}) as Partial<Site>;
  const candidate = { ...defaultSite, ...v, nav: { ...defaultSite.nav, ...(v.nav ?? {}) } };
  const parsed = siteSchema.safeParse(candidate);
  return parsed.success ? parsed.data : defaultSite;
}
