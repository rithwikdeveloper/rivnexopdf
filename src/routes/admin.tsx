import { createFileRoute, Outlet, useNavigate, useRouterState } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useEffect } from "react";
import { adminRecordLogout } from "@/lib/admin.functions";
import { adminAccessQuery } from "@/hooks/use-admin-access";
import { useSession } from "@/hooks/use-session";
import { supabase } from "@/integrations/supabase/client";
import { AdminShell } from "@/components/admin-shell";

const IDLE_MS = 15 * 60_000;

export const Route = createFileRoute("/admin")({
  ssr: false,
  head: () => ({
    meta: [
      { title: "Administrator — RIVNEXO PDF" },
      { name: "description", content: "Private administrator area for RIVNEXO PDF." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "Administrator — RIVNEXO PDF" },
      { property: "og:description", content: "Private administrator area for RIVNEXO PDF." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: AdminLayout,
});

function AdminLayout() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const pathname = useRouterState({ select: (s) => s.location.pathname });
  const { session, ready } = useSession();
  const signedIn = ready && !!session;
  const access = useQueryClient() && useAdminAccessQuery(signedIn);
  const isLoginPage = pathname === "/admin/login";
  const isAdmin = !!access.data?.isAdmin && access.data?.status !== "suspended";
  const checking = signedIn && access.isPending;

  // Non-administrators never see a protected admin page.
  useEffect(() => {
    if (checking) return;
    if (!isAdmin && !isLoginPage) void navigate({ to: "/admin/login", replace: true });
  }, [checking, isAdmin, isLoginPage, navigate]);

  // Idle sessions are closed server-side, not just hidden in the browser.
  useEffect(() => {
    if (!isAdmin) return;
    let last = Date.now();
    const bump = () => {
      last = Date.now();
    };
    const events = ["click", "keydown", "scroll", "touchstart"] as const;
    events.forEach((e) => window.addEventListener(e, bump, { passive: true }));
    const timer = window.setInterval(async () => {
      if (Date.now() - last <= IDLE_MS) return;
      await adminRecordLogout({ reason: "idle" }).catch(() => undefined);
      await qc.cancelQueries();
      await supabase.auth.signOut();
      void navigate({ to: "/admin/login", replace: true });
    }, 30_000);
    return () => {
      events.forEach((e) => window.removeEventListener(e, bump));
      window.clearInterval(timer);
    };
  }, [isAdmin, navigate, qc]);

  if (checking) return <AdminNotice text="Checking administrator access…" />;
  if (!isAdmin) {
    if (isLoginPage) return <Outlet />;
    return <AdminNotice text="Administrator access required. Taking you to sign-in…" />;
  }
  return (
    <AdminShell>
      <Outlet />
    </AdminShell>
  );
}

function useAdminAccessQuery(enabled: boolean) {
  return useQuery({ ...adminAccessQuery, enabled });
}

function AdminNotice({ text }: { text: string }) {
  return (
    <div className="grid min-h-screen place-items-center bg-background px-4 text-center text-sm text-muted-foreground">
      <div>
        <div className="mx-auto mb-3 h-6 w-6 animate-spin rounded-full border-2 border-muted border-t-primary" />
        {text}
      </div>
    </div>
  );
}
