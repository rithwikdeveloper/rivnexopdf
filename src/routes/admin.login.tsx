import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useState } from "react";
import { toast } from "sonner";
import { ShieldCheck } from "lucide-react";
import { adminLogin } from "@/lib/admin.functions";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";

export const Route = createFileRoute("/admin/login")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Administrator sign in — RIVNEXO PDF" },
      { name: "description", content: "Sign in to the private RIVNEXO PDF administrator area." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Administrator sign in — RIVNEXO PDF" },
      { property: "og:description", content: "Sign in to the private RIVNEXO PDF administrator area." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminLoginPage,
});

function AdminLoginPage() {
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    setBusy(true);
    setError(null);
    const res = await adminLogin({ data: { username, password } }).catch(() => ({
      ok: false as const,
      error: "Sign-in is unavailable right now. Please try again.",
    }));
    setBusy(false);
    if (!res.ok) {
      setError(res.error);
      return;
    }
    const { error: setErr } = await supabase.auth.setSession(res.session);
    if (setErr) {
      setError("Signed in, but the session could not be restored. Please try again.");
      return;
    }
    toast.success("Signed in as administrator.");
    navigate({ to: "/admin", replace: true });
  }

  return (
    <div className="mx-auto flex min-h-screen w-full max-w-sm flex-col justify-center px-4 py-12">
      <div className="mb-6 flex items-center gap-2 font-display text-lg font-extrabold">
        <span className="grid h-8 w-8 place-items-center rounded-md bg-primary text-primary-foreground">
          <ShieldCheck className="h-4 w-4" />
        </span>
        <span>RIVNEXO PDF</span>
      </div>
      <h1 className="text-2xl font-extrabold">Administrator sign in</h1>
      <p className="mt-1 text-sm text-muted-foreground">
        This area is separate from the regular user sign-in.
      </p>

      <form onSubmit={submit} className="paper mt-6 space-y-4 p-5">
        <div className="space-y-1.5">
          <Label htmlFor="admin-username">Username</Label>
          <Input
            id="admin-username"
            value={username}
            autoComplete="username"
            required
            maxLength={64}
            onChange={(e) => setUsername(e.target.value)}
          />
        </div>
        <div className="space-y-1.5">
          <Label htmlFor="admin-password">Password</Label>
          <Input
            id="admin-password"
            type="password"
            value={password}
            autoComplete="current-password"
            required
            maxLength={200}
            onChange={(e) => setPassword(e.target.value)}
          />
        </div>
        {error && (
          <p role="alert" className="rounded-md border border-destructive/40 bg-destructive/5 px-3 py-2 text-sm text-destructive">
            {error}
          </p>
        )}
        <Button type="submit" className="w-full" disabled={busy}>
          {busy ? "Signing in…" : "Sign in"}
        </Button>
      </form>

      <p className="mt-4 text-sm text-muted-foreground">
        Forgot the password? Reset it from Supabase → Authentication → Users.
      </p>
      <Link to="/" className="mt-2 text-sm text-primary hover:underline">
        Back to the website
      </Link>
    </div>
  );
}
