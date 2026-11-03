import { createFileRoute } from "@tanstack/react-router";
import { queryOptions, useQuery, useQueryClient } from "@tanstack/react-query";
import { useState } from "react";
import { toast } from "sonner";
import { Plus } from "lucide-react";
import { adminDeleteFaq, adminListFaqs, adminSaveFaq } from "@/lib/admin.functions";
import { siteQuery } from "@/lib/site-query";
import {
  AdminPageHeader,
  ConfirmButton,
  EmptyState,
  ErrorState,
  Panel,
  SwitchField,
  TextAreaField,
  TextField,
  notifyError,
} from "@/components/admin-shell";
import { Button } from "@/components/ui/button";

const faqsQuery = queryOptions({
  queryKey: ["admin-faqs"],
  queryFn: () => adminListFaqs(),
  retry: false,
});

type Faq = NonNullable<Awaited<ReturnType<typeof adminListFaqs>>>[number];

export const Route = createFileRoute("/admin/faqs")({
  head: () => ({
    meta: [
      { title: "FAQs — RIVNEXO PDF admin" },
      { name: "description", content: "Manage the questions and answers shown on the public FAQ page." },
      { name: "robots", content: "noindex, nofollow" },
      { property: "og:title", content: "FAQs — RIVNEXO PDF admin" },
      { property: "og:description", content: "Manage the questions and answers shown on the public FAQ page." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: FaqsPage,
});

function FaqsPage() {
  const qc = useQueryClient();
  const { data, isPending, isError, refetch } = useQuery(faqsQuery);
  const [adding, setAdding] = useState(false);

  async function refresh() {
    await qc.invalidateQueries({ queryKey: faqsQuery.queryKey });
    await qc.invalidateQueries({ queryKey: siteQuery.queryKey });
  }

  return (
    <>
      <AdminPageHeader
        title="FAQs"
        description="Only published questions appear on the public FAQ page."
        action={
          <Button size="sm" onClick={() => setAdding(true)} disabled={adding}>
            <Plus className="mr-1 h-4 w-4" /> New question
          </Button>
        }
      />

      {isPending && <p className="text-sm text-muted-foreground">Loading questions…</p>}
      {isError && <ErrorState message="The FAQ list could not be loaded." onRetry={() => void refetch()} />}

      {data && (
        <div className="space-y-5">
          {adding && (
            <FaqEditor
              faq={null}
              onDone={async () => {
                setAdding(false);
                await refresh();
              }}
              onCancel={() => setAdding(false)}
            />
          )}

          {data.length === 0 && !adding ? (
            <EmptyState title="No questions yet" description="Add the first question to show it on the FAQ page." />
          ) : (
            data.map((f) => (
              <FaqEditor
                key={f.id}
                faq={f}
                onDone={refresh}
                onDelete={async () => {
                  try {
                    await adminDeleteFaq({ data: { id: f.id } });
                    toast.success("Question deleted.");
                    await refresh();
                  } catch (err) {
                    notifyError(err, "Could not delete the question.");
                    throw err;
                  }
                }}
              />
            ))
          )}
        </div>
      )}
    </>
  );
}

function FaqEditor({
  faq,
  onDone,
  onCancel,
  onDelete,
}: {
  faq: Faq | null;
  onDone: () => Promise<void>;
  onCancel?: () => void;
  onDelete?: () => Promise<void>;
}) {
  const [question, setQuestion] = useState(faq?.question ?? "");
  const [answer, setAnswer] = useState(faq?.answer ?? "");
  const [sortOrder, setSortOrder] = useState(faq?.sort_order ?? 0);
  const [published, setPublished] = useState(faq?.published ?? true);
  const [busy, setBusy] = useState(false);

  async function save() {
    if (question.trim().length < 3) {
      toast.error("The question needs at least 3 characters.");
      return;
    }
    if (!answer.trim()) {
      toast.error("An answer is required.");
      return;
    }
    setBusy(true);
    try {
      await adminSaveFaq({
        data: {
          id: faq?.id ?? null,
          question: question.trim(),
          answer: answer.trim(),
          sort_order: sortOrder,
          published,
        },
      });
      toast.success(faq ? "Question updated." : "Question added.");
      await onDone();
    } catch (err) {
      notifyError(err, "Could not save the question.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <Panel
      title={faq ? "Question" : "New question"}
      footer={
        <div className="flex flex-wrap items-center justify-between gap-3">
          <span className="text-xs text-muted-foreground">
            {faq ? `Order ${faq.sort_order}` : "Not saved yet"}
          </span>
          <div className="flex flex-wrap gap-2">
            {onDelete && (
              <ConfirmButton
                label="Delete"
                variant="destructive"
                confirmTitle="Delete this question?"
                confirmDescription="It will be removed from the public FAQ page immediately. This cannot be undone."
                confirmLabel="Delete question"
                onConfirm={onDelete}
              />
            )}
            {onCancel && (
              <Button size="sm" variant="outline" onClick={onCancel} disabled={busy}>
                Cancel
              </Button>
            )}
            <Button size="sm" onClick={save} disabled={busy}>
              {busy ? "Saving…" : faq ? "Save" : "Add question"}
            </Button>
          </div>
        </div>
      }
    >
      <div className="space-y-4">
        <TextField
          id={`q-${faq?.id ?? "new"}`}
          label="Question"
          value={question}
          maxLength={300}
          onChange={setQuestion}
        />
        <TextAreaField
          id={`a-${faq?.id ?? "new"}`}
          label="Answer"
          value={answer}
          rows={5}
          maxLength={3000}
          onChange={setAnswer}
        />
        <div className="grid gap-4 sm:grid-cols-2">
          <TextField
            id={`o-${faq?.id ?? "new"}`}
            label="Order"
            type="number"
            value={String(sortOrder)}
            onChange={(v) => {
              const n = Number.parseInt(v, 10);
              if (Number.isFinite(n)) setSortOrder(Math.max(0, Math.min(999, n)));
            }}
          />
          <div className="flex items-end">
            <SwitchField
              label="Published"
              description="Unpublished questions stay hidden from visitors."
              checked={published}
              onChange={setPublished}
            />
          </div>
        </div>
      </div>
    </Panel>
  );
}
