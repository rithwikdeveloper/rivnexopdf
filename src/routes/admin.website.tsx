import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { z } from "zod";
import { Plus, Trash2 } from "lucide-react";
import { adminSaveSite } from "@/lib/admin.functions";
import { siteQuery, useSite } from "@/lib/site-query";
import { siteSchema, type Site } from "@/lib/site-schema";
import { AdminPageHeader, Field, Panel, TextAreaField, TextField, notifyError } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

type Errors = Record<string, string>;

function issueMap(err: z.ZodError): Errors {
  const out: Errors = {};
  for (const issue of err.issues) {
    const key = issue.path.join(".");
    if (key && !out[key]) out[key] = issue.message;
  }
  return out;
}

export const Route = createFileRoute("/admin/website")({
  head: () => ({
    meta: [
      { title: "Website content — RIVNEXO PDF admin" },
      { name: "description", content: "Edit the public RIVNEXO PDF website content." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Website content — RIVNEXO PDF admin" },
      { property: "og:description", content: "Edit the public RIVNEXO PDF website content." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: WebsitePage,
});

function WebsitePage() {
  const qc = useQueryClient();
  const { site } = useSite();
  const [draft, setDraft] = useState<Site>(site);
  const [dirty, setDirty] = useState(false);
  const [errors, setErrors] = useState<Errors>({});
  const [busy, setBusy] = useState(false);

  // Keep the editor in step with saved content unless there are unsaved edits.
  useEffect(() => {
    if (!dirty) setDraft(site);
  }, [site, dirty]);

  function set<K extends keyof Site>(key: K, value: Site[K]) {
    setDraft((d) => ({ ...d, [key]: value }));
    setDirty(true);
  }

  function setNav(key: keyof Site["nav"], value: string) {
    setDraft((d) => ({ ...d, nav: { ...d.nav, [key]: value } }));
    setDirty(true);
  }

  function setLink(index: number, key: "label" | "url", value: string) {
    setDraft((d) => ({ ...d, footerLinks: d.footerLinks.map((l, i) => (i === index ? { ...l, [key]: value } : l)) }));
    setDirty(true);
  }

  async function save() {
    const parsed = siteSchema.safeParse(draft);
    if (!parsed.success) {
      setErrors(issueMap(parsed.error));
      toast.error("Fix the highlighted fields before saving.");
      return;
    }
    setErrors({});
    setBusy(true);
    try {
      await adminSaveSite({ data: { site: parsed.data, section: "website" } });
      await qc.invalidateQueries({ queryKey: siteQuery.queryKey });
      setDirty(false);
      toast.success("Website content saved.");
    } catch (err) {
      notifyError(err, "Could not save the website content.");
    } finally {
      setBusy(false);
    }
  }

  function cancel() {
    setDraft(site);
    setErrors({});
    setDirty(false);
  }

  return (
    <>
      <AdminPageHeader
        title="Website"
        description="Everything here is shown on the public site. Text is rendered as plain text, so no scripts or markup can be injected."
        action={
          <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={cancel} disabled={!dirty || busy}>
              Cancel
            </Button>
            <Button size="sm" onClick={save} disabled={!dirty || busy}>
              {busy ? "Saving…" : "Save changes"}
            </Button>
          </div>
        }
      />

      {dirty && (
        <p className="mb-4 rounded-md border border-warning/50 bg-warning/10 px-3 py-2 text-sm">
          You have unsaved changes.
        </p>
      )}

      <div className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_320px]">
        <div className="space-y-6">
          <Panel title="Branding">
            <div className="grid gap-4 sm:grid-cols-2">
              <TextField
                id="siteName"
                label="Website name"
                value={draft.siteName}
                maxLength={60}
                error={errors["siteName"]}
                onChange={(v) => set("siteName", v)}
              />
              <TextField
                id="logoUrl"
                label="Logo image URL"
                value={draft.logoUrl}
                maxLength={500}
                placeholder="https://…"
                hint="Leave empty to show the built-in mark."
                error={errors["logoUrl"]}
                onChange={(v) => set("logoUrl", v)}
              />
              <TextField
                id="primaryColor"
                label="Brand colour"
                value={draft.primaryColor}
                maxLength={7}
                placeholder="#D9452B"
                hint="A hex colour, or empty for the default."
                error={errors["primaryColor"]}
                onChange={(v) => set("primaryColor", v)}
              />
              <Field label="Theme" hint="Applies across the whole site.">
                <div className="flex gap-2">
                  {(["light", "dark"] as const).map((t) => (
                    <Button
                      key={t}
                      type="button"
                      size="sm"
                      variant={draft.theme === t ? "default" : "outline"}
                      onClick={() => set("theme", t)}
                    >
                      {t === "light" ? "Light" : "Dark"}
                    </Button>
                  ))}
                </div>
              </Field>
            </div>
          </Panel>

          <Panel title="Homepage">
            <div className="space-y-4">
              <TextField
                id="heroTitle"
                label="Main heading"
                value={draft.heroTitle}
                maxLength={120}
                error={errors["heroTitle"]}
                onChange={(v) => set("heroTitle", v)}
              />
              <TextAreaField
                id="heroSubtitle"
                label="Intro text"
                value={draft.heroSubtitle}
                rows={3}
                maxLength={300}
                error={errors["heroSubtitle"]}
                onChange={(v) => set("heroSubtitle", v)}
              />
            </div>
          </Panel>

          <Panel title="Navigation labels">
            <div className="grid gap-4 sm:grid-cols-2">
              {(["home", "about", "faq", "contact"] as const).map((k) => (
                <TextField
                  key={k}
                  id={`nav-${k}`}
                  label={k === "home" ? "Tools link" : k === "faq" ? "FAQ link" : k === "about" ? "About link" : "Contact link"}
                  value={draft.nav[k]}
                  maxLength={30}
                  error={errors[`nav.${k}`]}
                  onChange={(v) => setNav(k, v)}
                />
              ))}
            </div>
          </Panel>

          <Panel title="Footer" description="The short line shown at the bottom of every page.">
            <div className="space-y-4">
              <TextAreaField
                id="footerText"
                label="Footer text"
                value={draft.footerText}
                rows={2}
                maxLength={300}
                error={errors["footerText"]}
                onChange={(v) => set("footerText", v)}
              />
              <Field label="Footer links">
                <div className="space-y-2">
                  {draft.footerLinks.map((l, i) => (
                    <div key={i} className="flex items-start gap-2">
                      <div className="flex-1 space-y-2">
                        <Input
                          value={l.label}
                          maxLength={40}
                          placeholder="Label"
                          aria-label={`Footer link ${i + 1} label`}
                          onChange={(e) => setLink(i, "label", e.target.value)}
                        />
                        <Input
                          value={l.url}
                          maxLength={500}
                          placeholder="/privacy or https://…"
                          aria-label={`Footer link ${i + 1} address`}
                          onChange={(e) => setLink(i, "url", e.target.value)}
                        />
                        {(errors[`footerLinks.${i}.label`] || errors[`footerLinks.${i}.url`]) && (
                          <p className="text-xs font-medium text-destructive">
                            {errors[`footerLinks.${i}.label`] ?? errors[`footerLinks.${i}.url`]}
                          </p>
                        )}
                      </div>
                      <Button
                        size="icon"
                        variant="ghost"
                        aria-label="Remove footer link"
                        disabled={draft.footerLinks.length === 0}
                        onClick={() => set("footerLinks", draft.footerLinks.filter((_, j) => j !== i))}
                      >
                        <Trash2 className="h-4 w-4" />
                      </Button>
                    </div>
                  ))}
                  {draft.footerLinks.length < 10 && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => set("footerLinks", [...draft.footerLinks, { label: "", url: "" }])}
                    >
                      <Plus className="mr-1 h-4 w-4" /> Add link
                    </Button>
                  )}
                </div>
              </Field>
            </div>
          </Panel>

          <Panel title="Pages" description="Long-form text shown on the About, Privacy and Terms pages.">
            <div className="space-y-4">
              <TextAreaField
                id="about"
                label="About content"
                value={draft.about}
                rows={8}
                maxLength={5000}
                error={errors["about"]}
                onChange={(v) => set("about", v)}
              />
              <TextAreaField
                id="privacy"
                label="Privacy policy"
                value={draft.privacy}
                rows={10}
                maxLength={20000}
                error={errors["privacy"]}
                onChange={(v) => set("privacy", v)}
              />
              <TextAreaField
                id="terms"
                label="Terms of use"
                value={draft.terms}
                rows={10}
                maxLength={20000}
                error={errors["terms"]}
                onChange={(v) => set("terms", v)}
              />
            </div>
          </Panel>

          <Panel title="Contact and help">
            <div className="space-y-4">
              <TextField
                id="contactEmail"
                label="Support email"
                value={draft.contactEmail}
                type="email"
                placeholder="support@example.com"
                error={errors["contactEmail"]}
                onChange={(v) => set("contactEmail", v)}
              />
              <TextAreaField
                id="contactText"
                label="Contact page text"
                value={draft.contactText}
                rows={4}
                maxLength={2000}
                error={errors["contactText"]}
                onChange={(v) => set("contactText", v)}
              />
              <TextAreaField
                id="helpText"
                label="Help text"
                value={draft.helpText}
                rows={4}
                maxLength={2000}
                error={errors["helpText"]}
                onChange={(v) => set("helpText", v)}
              />
            </div>
          </Panel>
        </div>

        <div className="space-y-4 xl:sticky xl:top-6 xl:self-start">
          <Panel title="Preview" description="How the homepage header will look.">
            <div className="rounded-lg border bg-muted/40 p-4">
              <p className="text-xs font-medium uppercase tracking-wider text-muted-foreground">
                {draft.siteName || "Website name"}
              </p>
              <p className="mt-2 font-display text-xl font-extrabold leading-tight">
                {draft.heroTitle || "Main heading"}
              </p>
              {draft.heroSubtitle && <p className="mt-2 text-sm text-muted-foreground">{draft.heroSubtitle}</p>}
            </div>
            {draft.announcementEnabled && draft.announcementText && (
              <div className="mt-3 rounded-md bg-ink px-3 py-2 text-center text-xs text-ink-foreground">
                {draft.announcementText}
              </div>
            )}
            <p className="mt-3 text-xs text-muted-foreground">
              Save to publish. Open the site in another tab to see it live.
            </p>
          </Panel>
        </div>
      </div>
    </>
  );
}
