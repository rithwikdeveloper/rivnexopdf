import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useEffect, useState } from "react";
import { toast } from "sonner";
import { adminChangePassword, adminGetAccount, adminSaveSite } from "@/lib/admin.functions";
import { siteQuery, useSite } from "@/lib/site-query";
import { siteSchema } from "@/lib/site-schema";
import {
  AdminPageHeader,
  AdminSignOut,
  Field,
  Panel,
  SwitchField,
  TextAreaField,
  TextField,
  notifyError,
} from "@/components/admin-shell";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";

const accountQuery = queryOptions({
  queryKey: ["admin-account"],
  queryFn: () => adminGetAccount(),
  retry: false,
});

export const Route = createFileRoute("/admin/settings")({
  head: () => ({
    meta: [
      { title: "Settings — RIVNEXO PDF admin" },
      { name: "description", content: "Site-wide settings and administrator account controls." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Settings — RIVNEXO PDF admin" },
      { property: "og:description", content: "Site-wide settings and administrator account controls." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: SettingsPage,
});

function SettingsPage() {
  const qc = useQueryClient();
  const { site } = useSite();
  const account = useQuery(accountQuery);

  const [maintenanceMode, setMaintenanceMode] = useState(site.maintenanceMode);
  const [maintenanceMessage, setMaintenanceMessage] = useState(site.maintenanceMessage);
  const [announcementEnabled, setAnnouncementEnabled] = useState(site.announcementEnabled);
  const [announcementText, setAnnouncementText] = useState(site.announcementText);
  const [contactEmail, setContactEmail] = useState(site.contactEmail);
  const [googleLogin, setGoogleLogin] = useState(site.googleLogin);
  const [busy, setBusy] = useState(false);

  useEffect(() => {
    setMaintenanceMode(site.maintenanceMode);
    setMaintenanceMessage(site.maintenanceMessage);
    setAnnouncementEnabled(site.announcementEnabled);
    setAnnouncementText(site.announcementText);
    setContactEmail(site.contactEmail);
    setGoogleLogin(site.googleLogin);
  }, [site]);

  const dirty =
    maintenanceMode !== site.maintenanceMode ||
    maintenanceMessage !== site.maintenanceMessage ||
    announcementEnabled !== site.announcementEnabled ||
    announcementText !== site.announcementText ||
    contactEmail !== site.contactEmail ||
    googleLogin !== site.googleLogin;

  async function save() {
    const parsed = siteSchema.safeParse({ ...site, maintenanceMode, maintenanceMessage, announcementEnabled, announcementText, contactEmail, googleLogin });
    if (!parsed.success) {
      toast.error(parsed.error.issues[0]?.message ?? "Check the values before saving.");
      return;
    }
    setBusy(true);
    try {
      await adminSaveSite({ data: { site: parsed.data, section: "settings" } });
      await qc.invalidateQueries({ queryKey: siteQuery.queryKey });
      toast.success("Settings saved.");
    } catch (err) {
      notifyError(err, "Could not save the settings.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <>
      <AdminPageHeader
        title="Settings"
        description="Site-wide switches and your administrator account."
        action={
          <Button size="sm" onClick={save} disabled={!dirty || busy}>
            {busy ? "Saving…" : "Save settings"}
          </Button>
        }
      />

      <div className="grid gap-6 lg:grid-cols-2">
        <div className="space-y-6">
          <Panel title="Availability">
            <div className="space-y-4">
              <SwitchField
                label="Maintenance mode"
                description="Shows a notice on the homepage. Registered users can still sign in and use tools."
                checked={maintenanceMode}
                onChange={setMaintenanceMode}
              />
              <TextAreaField
                id="maintenanceMessage"
                label="Maintenance notice"
                value={maintenanceMessage}
                rows={2}
                maxLength={300}
                onChange={setMaintenanceMessage}
              />
            </div>
          </Panel>

          <Panel title="Homepage announcement">
            <div className="space-y-4">
              <SwitchField
                label="Show announcement"
                description="A single line across the very top of every page."
                checked={announcementEnabled}
                onChange={setAnnouncementEnabled}
              />
              <TextAreaField
                id="announcementText"
                label="Announcement text"
                value={announcementText}
                rows={2}
                maxLength={200}
                onChange={setAnnouncementText}
              />
            </div>
          </Panel>

          <Panel title="Support contact">
            <TextField
              id="settings-contactEmail"
              label="Support email"
              type="email"
              value={contactEmail}
              placeholder="support@example.com"
              hint="Shown on the contact page. Leave empty to hide the address."
              onChange={setContactEmail}
            />
          </Panel>

          <Panel title="Feature availability">
            <div className="space-y-4">
              <SwitchField
                label="Google sign-in"
                description="Shows a Google button on the sign-in page."
                checked={googleLogin}
                onChange={setGoogleLogin}
              />
              <p className="text-xs text-muted-foreground">
                Turning this on only shows the button. Google sign-in also needs the Google provider enabled in
                Supabase → Authentication → Sign-in / methods, with a Google OAuth client pointing at this project.
              </p>
            </div>
          </Panel>
        </div>

        <div className="space-y-6">
          <Panel title="Administrator account">
            {account.isPending && <p className="text-sm text-muted-foreground">Loading account…</p>}
            {account.isError && (
              <p className="text-sm text-destructive">The account details could not be loaded.</p>
            )}
            {account.data && (
              <dl className="space-y-2 text-sm">
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Admin username</dt>
                  <dd className="font-medium">{account.data.username ?? "not linked"}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Email on file</dt>
                  <dd className="min-w-0 truncate font-medium">{account.data.email ?? "none"}</dd>
                </div>
                <div className="flex justify-between gap-4">
                  <dt className="text-muted-foreground">Idle sign-out</dt>
                  <dd className="font-medium">after 15 minutes</dd>
                </div>
              </dl>
            )}
            <div className="mt-4">
              <AdminSignOut className="w-full sm:w-auto" />
            </div>
          </Panel>

          <ChangePasswordPanel />
        </div>
      </div>
    </>
  );
}

function ChangePasswordPanel() {
  const [current, setCurrent] = useState("");
  const [next, setNext] = useState("");
  const [confirm, setConfirm] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    if (next.length < 8) {
      toast.error("The new password needs at least 8 characters.");
      return;
    }
    if (next !== confirm) {
      toast.error("The two new passwords do not match.");
      return;
    }
    setBusy(true);
    try {
      await adminChangePassword({ data: { currentPassword: current, newPassword: next } });
      toast.success("Password changed. You stay signed in on this device.");
      setCurrent("");
      setNext("");
      setConfirm("");
    } catch (err) {
      notifyError(err, "Could not change the password.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel title="Change password" description="Passwords are never displayed or stored in plain text.">
      <form onSubmit={submit} className="space-y-4">
        <Field label="Current password">
          <Input
            type="password"
            value={current}
            autoComplete="current-password"
            required
            maxLength={200}
            onChange={(e) => setCurrent(e.target.value)}
          />
        </Field>
        <Field label="New password" hint="At least 8 characters.">
          <Input
            type="password"
            value={next}
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={200}
            onChange={(e) => setNext(e.target.value)}
          />
        </Field>
        <Field label="Repeat new password">
          <Input
            type="password"
            value={confirm}
            autoComplete="new-password"
            required
            minLength={8}
            maxLength={200}
            onChange={(e) => setConfirm(e.target.value)}
          />
        </Field>
        <Button type="submit" disabled={busy} className="w-full">
          {busy ? "Changing…" : "Change password"}
        </Button>
      </form>
    </Panel>
  );
}
