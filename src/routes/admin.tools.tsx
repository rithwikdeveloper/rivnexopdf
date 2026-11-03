import { createFileRoute } from "@tanstack/react-router";
import { useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { adminUpdateTool } from "@/lib/admin.functions";
import { siteQuery, useSite } from "@/lib/site-query";
import { AdminPageHeader, ErrorState, Panel, SwitchField, TextAreaField, TextField, notifyError } from "@/components/admin-shell";
import { Button } from "@/components/ui/button";

type Tool = {
  slug: string;
  name: string;
  description: string;
  category: string;
  sort_order: number;
  enabled: boolean;
  maintenance_message: string | null;
};

export const Route = createFileRoute("/admin/tools")({
  head: () => ({
    meta: [
      { title: "PDF tools — RIVNEXO PDF admin" },
      { name: "description", content: "Control which PDF tools are available and how they are listed." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "PDF tools — RIVNEXO PDF admin" },
      { property: "og:description", content: "Control which PDF tools are available and how they are listed." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ToolsPage,
});

function ToolsPage() {
  const { tools } = useSite();
  const sorted = [...tools].sort((a, b) => a.sort_order - b.sort_order);

  return (
    <>
      <AdminPageHeader
        title="PDF tools"
        description="Turning a tool off hides it from the homepage and blocks it for signed-in users. Every tool stays free."
      />
      {sorted.length === 0 ? (
        <ErrorState message="No tools are in the catalogue. Tools are managed in the database." />
      ) : (
        <div className="space-y-5">
          {sorted.map((t) => (
            <ToolEditor key={t.slug} tool={t} />
          ))}
        </div>
      )}
    </>
  );
}

function ToolEditor({ tool }: { tool: Tool }) {
  const qc = useQueryClient();
  const [name, setName] = useState(tool.name);
  const [description, setDescription] = useState(tool.description);
  const [category, setCategory] = useState(tool.category);
  const [sortOrder, setSortOrder] = useState(tool.sort_order);
  const [enabled, setEnabled] = useState(tool.enabled);
  const [message, setMessage] = useState(tool.maintenance_message ?? "");
  const [busy, setBusy] = useState(false);

  const dirty =
    name !== tool.name ||
    description !== tool.description ||
    category !== tool.category ||
    sortOrder !== tool.sort_order ||
    enabled !== tool.enabled ||
    message !== (tool.maintenance_message ?? "");

  async function save() {
    if (!name.trim()) {
      toast.error("A display name is required.");
      return;
    }
    if (!category.trim()) {
      toast.error("A category is required.");
      return;
    }
    setBusy(true);
    try {
      await adminUpdateTool({
        data: {
          slug: tool.slug,
          name: name.trim(),
          description: description.trim(),
          category: category.trim(),
          sort_order: sortOrder,
          enabled,
          maintenance_message: enabled ? null : message.trim() || null,
        },
      });
      await qc.invalidateQueries({ queryKey: siteQuery.queryKey });
      toast.success(`${name.trim()} saved.`);
    } catch (err) {
      notifyError(err, "Could not save the tool.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title={tool.name}
      description={`Address: /tools/${tool.slug}`}
      footer={
        <div className="flex items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">{dirty ? "Unsaved changes" : "Saved"}</span>
          <div className="flex gap-2">
            <Button
              size="sm"
              variant="outline"
              disabled={!dirty || busy}
              onClick={() => {
                setName(tool.name);
                setDescription(tool.description);
                setCategory(tool.category);
                setSortOrder(tool.sort_order);
                setEnabled(tool.enabled);
                setMessage(tool.maintenance_message ?? "");
              }}
            >
              Cancel
            </Button>
            <Button size="sm" disabled={!dirty || busy} onClick={save}>
              {busy ? "Saving…" : "Save"}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField id={`name-${tool.slug}`} label="Display name" value={name} maxLength={60} onChange={setName} />
          <TextField
            id={`category-${tool.slug}`}
            label="Category"
            value={category}
            maxLength={40}
            hint="Tools are grouped under this heading on the homepage."
            onChange={setCategory}
          />
          <TextField
            id={`order-${tool.slug}`}
            label="Homepage order"
            type="number"
            value={String(sortOrder)}
            hint="Lower numbers appear first."
            onChange={(v) => {
              const n = Number.parseInt(v, 10);
              if (Number.isFinite(n)) setSortOrder(Math.max(0, Math.min(999, n)));
            }}
          />
          <div className="flex items-end">
            <SwitchField
              label="Available to users"
              description="Off means the tool is hidden and cannot be opened."
              checked={enabled}
              onChange={setEnabled}
            />
          </div>
        </div>
        <TextAreaField
          id={`desc-${tool.slug}`}
          label="Description"
          value={description}
          rows={2}
          maxLength={300}
          onChange={setDescription}
        />
        {!enabled && (
          <TextAreaField
            id={`msg-${tool.slug}`}
            label="Message shown while unavailable"
            value={message}
            rows={2}
            maxLength={300}
            hint="Shown to anyone who opens the tool while it is switched off."
            onChange={setMessage}
          />
        )}
      </div>
    </Panel>
  );
}
