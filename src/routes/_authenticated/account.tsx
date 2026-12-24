import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";
import { useSession } from "@/hooks/use-session";

export const Route = createFileRoute("/_authenticated/account")({
  head: () => ({
    meta: [
      { title: "Your account — RIVNEXO PDF" },
      { name: "description", content: "Manage your RIVNEXO PDF account." },
      { property: "og:title", content: "Your account — RIVNEXO PDF" },
      { property: "og:description", content: "Manage your RIVNEXO PDF account." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: Account,
});

function Account() {
  const navigate = useNavigate();
  const qc = useQueryClient();
  const { session } = useSession();
  async function signOut() {
    await qc.cancelQueries();
    await supabase.auth.signOut();
    navigate({ to: "/auth", replace: true });
  }
  return (
    <div className="mx-auto max-w-md px-4 py-16">
      <h1 className="mb-6 text-3xl font-extrabold">Your account</h1>
      <div className="paper mb-6 rounded-xl p-5">
        <p className="text-sm text-muted-foreground">Email address</p>
        <p className="mt-1 break-words font-semibold" data-testid="account-email">
          {session?.user.email ?? "Email not available"}
        </p>
      </div>
      <Button variant="outline" onClick={signOut}>Sign out</Button>
    </div>
  );
}
