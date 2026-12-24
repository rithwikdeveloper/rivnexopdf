import { z } from "zod";

// Only http(s), mailto and same-site paths are allowed for links (blocks javascript: etc.).
export const safeUrl = z
  .string()
  .trim()
  .max(500)
  .refine((v) => v === "" || /^(https?:\/\/|mailto:|\/(?!\/))/i.test(v), "Link must start with https://, mailto: or /");

const text = (max: number) => z.string().trim().max(max);

const defaultAbout = `RIVNEXO PDF provides simple, free tools for everyday PDF tasks.

Our tools help you merge, split, compress, convert, rotate, watermark and organize PDF files directly in your browser. The interface is designed to be clear and practical, so you can finish common document tasks without complicated software.

Whenever possible, processing happens in your browser. This means your files can stay on your device while you work. You are always responsible for reviewing the output and keeping backup copies of important documents.

RIVNEXO PDF is built for students, professionals, small businesses and anyone who needs a straightforward way to work with PDFs.

For questions or feedback, please use the contact details published on this website.`;

const defaultTerms = `Last updated: December 24, 2026

1. Acceptance of these terms

By accessing or using RIVNEXO PDF, you agree to these Terms of Use. If you do not agree, please do not use the service.

2. The service

RIVNEXO PDF provides browser-based tools for working with PDF files, including merging, splitting, compressing, converting, rotating, watermarking and related tasks. Features may change, be temporarily unavailable, or be discontinued at any time.

3. Your files and responsibility

Our tools are designed to process files in your browser. You are responsible for keeping your own backup copies, checking the output, and ensuring that you have the right to upload and process every file you use. Do not use the service to process unlawful, infringing, harmful, or confidential material unless you are authorized to do so.

4. Acceptable use

You may not misuse the service, interfere with its operation, attempt unauthorized access, introduce malicious code, abuse automated requests, or use it in a way that violates applicable law or the rights of others.

5. Intellectual property

You retain ownership of the files and content you process. RIVNEXO PDF and its original software, design, branding, and content remain protected by applicable intellectual-property laws. These terms do not transfer ownership of either your content or our materials.

6. No warranty

The service is provided on an “as is” and “as available” basis. To the extent permitted by law, we make no warranties that the service will be uninterrupted, error-free, secure, or suitable for a particular purpose. You should independently verify important results before relying on them.

7. Limitation of liability

To the extent permitted by law, RIVNEXO PDF is not liable for indirect, incidental, special, consequential, or loss-of-data damages arising from your use of, or inability to use, the service.

8. Changes and termination

We may update these terms or limit, suspend, or end access to the service when reasonably necessary. The updated terms will be published on this page, and continued use after an update means you accept the revised terms.

9. Contact

Questions about these terms can be sent through the contact details published on the RIVNEXO PDF website.`;

const defaultPrivacy = `Last updated: December 24, 2026

1. Overview

RIVNEXO PDF respects your privacy. This policy explains what information may be handled when you use our website and browser-based PDF tools.

2. Files you process

Whenever a tool supports browser-based processing, your PDF files are handled on your device and are not uploaded to RIVNEXO PDF by that tool. You are responsible for reviewing the tool's behavior, keeping backup copies, and avoiding files you are not authorized to process.

Some features or future services may require a file to be sent to a server. If that happens, we will describe the server-side processing in the relevant feature and handle the file only for the purpose of providing that feature.

3. Information we may collect

We may receive information you choose to provide, such as an email address when you contact support or create an account. We may also receive limited technical information needed to operate and protect the website, such as browser details, approximate usage information, error reports, and security logs.

4. How we use information

We use information to provide and maintain the website, respond to requests, improve reliability, prevent abuse, protect the service, and comply with legal obligations. We do not sell your personal information.

5. Cookies and third parties

The website may use essential storage or cookies for authentication, security, preferences, and service operation. We may rely on infrastructure providers for hosting, authentication, database, error reporting, or security services. Those providers may process information only as needed to provide their services and under their own terms and policies.

6. Retention and security

We keep information only for as long as reasonably necessary for the purposes described above, legal requirements, or legitimate security and operational needs. No online service can guarantee absolute security, so do not submit information unless you are comfortable doing so.

7. Your choices and rights

Depending on where you live, you may have rights to request access to, correction of, deletion of, or information about the personal data we hold about you. To make a request, use the contact details published on this website. We may need to verify your identity before completing a request.

8. Children

RIVNEXO PDF is not directed to children under the age required by applicable law. We do not knowingly collect personal information from children without appropriate authorization.

9. Changes to this policy

We may update this policy when our practices or legal obligations change. The updated policy will be published on this page, and the date above will show when it was last revised.

10. Contact

Questions about this privacy policy can be sent through the contact details published on the RIVNEXO PDF website.`;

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
  about: defaultAbout,
  contactEmail: "rivnexo.app@gmail.com",
  contactText: "",
  helpText: "",
  privacy: defaultPrivacy,
  terms: defaultTerms,
  maintenanceMode: false,
  maintenanceMessage: "We're doing some maintenance. Please check back soon.",
  announcementEnabled: false,
  announcementText: "",
  googleLogin: false,
};

export function mergeSite(value: unknown): Site {
  const v = (value && typeof value === "object" ? value : {}) as Partial<Site>;
  const candidate = {
    ...defaultSite,
    ...v,
    about: v.about?.trim() ? v.about : defaultSite.about,
    privacy: v.privacy?.trim() ? v.privacy : defaultSite.privacy,
    terms: v.terms?.trim() ? v.terms : defaultSite.terms,
    nav: { ...defaultSite.nav, ...(v.nav ?? {}) },
  };
  const parsed = siteSchema.safeParse(candidate);
  return parsed.success ? parsed.data : defaultSite;
}
