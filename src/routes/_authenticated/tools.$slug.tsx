import { useEffect, useState, useRef, type ChangeEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { ArrowLeft, ArrowRight, Download, FileImage, FileText, ShieldCheck, Upload } from "lucide-react";
import { Button } from "@/components/ui/button";
import { supabase } from "@/integrations/supabase/client";
import { useSite } from "@/lib/site-query";
import { cloudConvertFile } from "@/lib/cloudconvert.functions";
import {
  addPageNumbers,
  cropPdf,
  ocrPdf,
  replacePdfText,
  addWatermark,
  imagesToPdf,
  mergePdfs,
  optimizePdf,
  PdfToolError,
  removePdfPages,
  renderPdfPage,
  renderPdfEditorPage,
  renderPdfToImages,
  rotatePdf,
  splitPdf,
  type PdfDownload,
  type PdfTextLayoutItem,
} from "@/lib/pdf-browser";

export const Route = createFileRoute("/_authenticated/tools/$slug")({
  head: () => ({
    meta: [
      { title: "PDF tool — RIVNEXO PDF" },
      { name: "description", content: "Free PDF tools that work privately in your browser." },
      { property: "og:title", content: "PDF tool — RIVNEXO PDF" },
      { property: "og:description", content: "Free PDF tools that work privately in your browser." },
      { property: "og:type", content: "website" },
      { name: "twitter:card", content: "summary" },
    ],
  }),
  component: ToolPage,
});

const PDF_TOOLS = new Set([
  "merge",
  "split",
  "delete-pages",
  "rotate",
  "compress",
  "image-to-pdf",
  "pdf-to-image",
  "watermark",
  "edit",
  "ocr",
  "page-numbers",
  "viewer",
  "pdf-to-word",
  "pdf-to-powerpoint",
  "pdf-to-excel",
  "word-to-pdf",
  "powerpoint-to-pdf",
  "excel-to-pdf",
  "jpg-to-pdf",
  "html-to-pdf",
  "unlock-pdf",
  "protect-pdf",
  "crop-pdf",
]);
const MAX_FILE_BYTES = 50 * 1024 * 1024;
const MAX_TOTAL_BYTES = 100 * 1024 * 1024;

function ToolPage() {
  const { slug } = Route.useParams();
  const { tools } = useSite();
  const tool = tools.find((item) => item.slug === slug);
  const [files, setFiles] = useState<File[]>([]);
  const [pageRange, setPageRange] = useState("1");
  const [watermark, setWatermark] = useState("");
  const [replacementText, setReplacementText] = useState("");
  const [cloudPassword, setCloudPassword] = useState("");
  const [cropMargin, setCropMargin] = useState("24");
  const [selectedTextIndex, setSelectedTextIndex] = useState<number | null>(null);
  const [editorItems, setEditorItems] = useState<PdfTextLayoutItem[]>([]);
  const [editorViewport, setEditorViewport] = useState({ width: 0, height: 0 });
  const [editorPage, setEditorPage] = useState(1);
  const [editorPageCount, setEditorPageCount] = useState(0);
  const [outputs, setOutputs] = useState<PdfDownload[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const [viewerPage, setViewerPage] = useState(1);
  const [viewerPageCount, setViewerPageCount] = useState(0);
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const editorCanvasRef = useRef<HTMLCanvasElement>(null);

  if (!tool || !PDF_TOOLS.has(slug)) {
    return <div className="mx-auto max-w-3xl px-4 py-16">Tool not found.</div>;
  }

  const isImageTool = slug === "image-to-pdf" || slug === "jpg-to-pdf";
  const isMerge = slug === "merge";
  const isViewer = slug === "viewer";
  const needsRange = slug === "split" || slug === "delete-pages";
  const isEdit = slug === "edit";
  const isOcr = slug === "ocr";
  const isCloudConvertTool = ["pdf-to-word", "pdf-to-powerpoint", "pdf-to-excel", "word-to-pdf", "powerpoint-to-pdf", "excel-to-pdf", "html-to-pdf", "unlock-pdf", "protect-pdf"].includes(slug);
  const inputLabel = isImageTool ? "Select JPG or PNG images" : isMerge ? "Select PDF files to merge" : isCloudConvertTool ? "Select a file for online conversion" : "Select a PDF file";
  const cloudAccept = slug === "word-to-pdf" ? ".doc,.docx,application/msword,application/vnd.openxmlformats-officedocument.wordprocessingml.document" : slug === "powerpoint-to-pdf" ? ".ppt,.pptx,application/vnd.ms-powerpoint,application/vnd.openxmlformats-officedocument.presentationml.presentation" : slug === "excel-to-pdf" ? ".xls,.xlsx,application/vnd.ms-excel,application/vnd.openxmlformats-officedocument.spreadsheetml.sheet" : slug === "html-to-pdf" ? ".html,.htm,text/html" : "application/pdf,.pdf";

  useEffect(() => {
    if (!isEdit || !files[0] || !editorCanvasRef.current) return;
    let cancelled = false;
    setBusy(true);
    setError("");
    void renderPdfEditorPage(files[0], editorPage, editorCanvasRef.current)
      .then((result) => {
        if (cancelled) return;
        setEditorItems(result.items);
        setEditorViewport({ width: result.width, height: result.height });
        setEditorPageCount(result.pageCount);
        setSelectedTextIndex(null);
      })
      .catch((cause) => {
        if (!cancelled) setError(cause instanceof PdfToolError ? cause.message : "We couldn't display this PDF.");
      })
      .finally(() => {
        if (!cancelled) setBusy(false);
      });
    return () => {
      cancelled = true;
    };
  }, [editorPage, files, isEdit]);

  function onFilesChanged(event: ChangeEvent<HTMLInputElement>) {
    const next = Array.from(event.currentTarget.files ?? []);
    setFiles(next);
    setOutputs([]);
    setError("");
    setViewerPage(1);
    setViewerPageCount(0);
    setEditorPage(1);
    setEditorPageCount(0);
    setEditorItems([]);
    setEditorViewport({ width: 0, height: 0 });
    setSelectedTextIndex(null);
  }

  async function runTool() {
    if (!tool || !tool.enabled) return;
    if (!files.length) {
      setError(isImageTool ? "Choose one or more images first." : "Choose a file first.");
      return;
    }
    if (files.some((file) => file.size > MAX_FILE_BYTES)) {
      setError("Each file must be smaller than 50 MB.");
      return;
    }
    if (files.reduce((total, file) => total + file.size, 0) > MAX_TOTAL_BYTES) {
      setError("Keep the total selected files under 100 MB.");
      return;
    }
    if ((isMerge && files.length < 2) || (isImageTool && files.length > 20)) {
      setError(isMerge ? "Choose at least two PDFs to merge." : "Choose up to 20 images at a time.");
      return;
    }

    setBusy(true);
    setError("");
    setOutputs([]);
    try {
      let result: PdfDownload[] = [];
      switch (slug) {
        case "merge":
          result = [await mergePdfs(files)];
          break;
        case "split": {
          const file = files[0];
          if (!file) throw new PdfToolError("Choose a PDF file first.");
          result = [await splitPdf(file, pageRange)];
          break;
        }
        case "delete-pages": {
          const file = files[0];
          if (!file) throw new PdfToolError("Choose a PDF file first.");
          result = [await removePdfPages(file, pageRange)];
          break;
        }
        case "rotate": {
          const file = files[0];
          if (!file) throw new PdfToolError("Choose a PDF file first.");
          result = [await rotatePdf(file)];
          break;
        }
        case "compress": {
          const file = files[0];
          if (!file) throw new PdfToolError("Choose a PDF file first.");
          result = [await optimizePdf(file)];
          break;
        }
        case "image-to-pdf":
        case "jpg-to-pdf":
          result = [await imagesToPdf(files)];
          break;
        case "pdf-to-image": {
          const file = files[0];
          if (!file) throw new PdfToolError("Choose a PDF file first.");
          result = await renderPdfToImages(file);
          break;
        }
        case "watermark": {
          const file = files[0];
          if (!file) throw new PdfToolError("Choose a PDF file first.");
          result = [await addWatermark(file, watermark)];
          break;
        }
        case "edit": {
          const file = files[0];
          if (!file) throw new PdfToolError("Choose a PDF file first.");
          if (selectedTextIndex === null) throw new PdfToolError("Click text in the preview first.");
          const selectedItem = editorItems[selectedTextIndex];
          if (!selectedItem) throw new PdfToolError("Select text in the preview first.");
          const occurrenceIndex = editorItems
            .slice(0, selectedTextIndex)
            .filter((item) => item.text.trim() === selectedItem.text.trim())
            .length;
          result = [await replacePdfText(file, selectedItem.text, replacementText, editorPage, occurrenceIndex)];
          const output = result[0];
          if (!output) throw new PdfToolError("The edited PDF could not be created.");
          setFiles([new File([output.blob], output.name, { type: "application/pdf" })]);
          setSelectedTextIndex(null);
          break;
        }
        case "ocr": {
          const file = files[0];
          if (!file) throw new PdfToolError("Choose a PDF file first.");
          result = [await ocrPdf(file)];
          break;
        }
        case "crop-pdf": {
          const file = files[0];
          if (!file) throw new PdfToolError("Choose a PDF file first.");
          result = [await cropPdf(file, Number(cropMargin))];
          break;
        }
        case "pdf-to-word":
        case "pdf-to-powerpoint":
        case "pdf-to-excel":
        case "word-to-pdf":
        case "powerpoint-to-pdf":
        case "excel-to-pdf":
        case "html-to-pdf":
        case "unlock-pdf":
        case "protect-pdf": {
          const file = files[0];
          if (!file) throw new PdfToolError("Choose a file first.");
          const formatBySlug: Record<string, string> = {
            "pdf-to-word": "docx",
            "pdf-to-powerpoint": "pptx",
            "pdf-to-excel": "xlsx",
            "word-to-pdf": "pdf",
            "powerpoint-to-pdf": "pdf",
            "excel-to-pdf": "pdf",
            "html-to-pdf": "pdf",
          };
          const operation = slug === "unlock-pdf" ? "pdf/decrypt" : slug === "protect-pdf" ? "pdf/encrypt" : "convert";
          const options = slug === "unlock-pdf" ? { password: cloudPassword } : slug === "protect-pdf" ? { set_password: cloudPassword } : undefined;
          if ((slug === "unlock-pdf" || slug === "protect-pdf") && !cloudPassword) throw new PdfToolError("Enter a PDF password first.");
          result = [await cloudConvertDownload(file, operation, formatBySlug[slug], options)];
          break;
        }
        case "page-numbers": {
          const file = files[0];
          if (!file) throw new PdfToolError("Choose a PDF file first.");
          result = [await addPageNumbers(file)];
          break;
        }
        case "viewer": {
          const file = files[0];
          const canvas = canvasRef.current;
          if (!file || !canvas) throw new PdfToolError("Choose a PDF file first.");
          const pageCount = await renderPdfPage(file, viewerPage, canvas);
          setViewerPageCount(pageCount);
          break;
        }
        default:
          throw new PdfToolError("This PDF tool is not available.");
      }
      setOutputs(result);
      if (slug !== "viewer") {
        void supabase.from("tool_history").insert({ tool: slug, status: "completed", file_name: null });
      }
    } catch (cause) {
      const fallbackMessage = isCloudConvertTool
        ? "Online conversion failed. Check the CloudConvert API key, file format, and try again."
        : "We couldn't process that file. Check it is a valid, unencrypted PDF or supported image and try again.";
      setError(cause instanceof PdfToolError ? cause.message : cause instanceof Error ? cause.message : fallbackMessage);
    } finally {
      setBusy(false);
    }
  }

  async function changeViewerPage(nextPage: number) {
    const file = files[0];
    const canvas = canvasRef.current;
    if (!file || !canvas || nextPage < 1 || (viewerPageCount > 0 && nextPage > viewerPageCount)) return;
    setBusy(true);
    setError("");
    try {
      const count = await renderPdfPage(file, nextPage, canvas);
      setViewerPage(nextPage);
      setViewerPageCount(count);
    } catch {
      setError("We couldn't display that page. Try opening the PDF again.");
    } finally {
      setBusy(false);
    }
  }

  async function prepareEditorWithOcr() {
    const file = files[0];
    if (!file) return;
    setBusy(true);
    setError("");
    try {
      const output = await ocrPdf(file);
      setFiles([new File([output.blob], output.name, { type: "application/pdf" })]);
      setEditorPage(1);
      setSelectedTextIndex(null);
    } catch (cause) {
      setError(cause instanceof PdfToolError ? cause.message : "We couldn't run OCR on this PDF.");
    } finally {
      setBusy(false);
    }
  }

  return (
    <div className="mx-auto max-w-4xl px-4 py-8 sm:py-12">
      <Link to="/" className="mb-7 inline-flex items-center gap-2 text-sm text-muted-foreground hover:text-foreground">
        <ArrowLeft className="size-4" aria-hidden="true" /> All PDF tools
      </Link>
      <div className="mb-7">
        <p className="mb-2 text-xs font-bold uppercase tracking-[0.16em] text-primary">Free PDF service</p>
        <h1 className="text-3xl font-extrabold tracking-tight sm:text-4xl">{tool.name}</h1>
        <p className="mt-3 max-w-2xl text-muted-foreground">{tool.description}</p>
      </div>

      {!tool.enabled ? (
        <div className="paper border border-amber-500/30 p-5 text-sm" role="status">
          {tool.maintenance_message || "This tool is currently unavailable. Please check back soon."}
        </div>
      ) : (
        <div className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_280px]">
          <section className="paper min-w-0 p-5 sm:p-7" aria-label={`${tool.name} workspace`}>
            <label htmlFor="pdf-files" className="mb-2 block text-sm font-semibold">{inputLabel}</label>
            <div className="rounded-xl border border-dashed border-border bg-muted/40 p-5 sm:p-7">
              <input
                id="pdf-files"
                type="file"
                multiple={isMerge || isImageTool}
                accept={isImageTool ? "image/jpeg,image/png,.jpg,.jpeg,.png" : isCloudConvertTool ? cloudAccept : "application/pdf,.pdf"}
                onChange={onFilesChanged}
                className="block w-full text-sm file:mr-3 file:rounded-lg file:border-0 file:bg-primary file:px-4 file:py-2.5 file:font-semibold file:text-primary-foreground hover:file:opacity-90"
                aria-describedby="file-guidance"
              />
              <p id="file-guidance" className="mt-3 flex items-start gap-2 text-xs leading-5 text-muted-foreground">
                <ShieldCheck className="mt-0.5 size-4 shrink-0 text-primary" aria-hidden="true" />
                Files are processed in this browser and are not uploaded or saved by us. Up to 50 MB per file, 100 MB total.
              </p>
              {files.length > 0 && (
                <ul className="mt-4 space-y-2 border-t border-border pt-3 text-sm" aria-label="Selected files">
                  {files.map((file) => (
                    <li key={`${file.name}-${file.size}`} className="grid grid-cols-[auto_minmax(0,1fr)_auto] items-center gap-2">
                      {isImageTool ? <FileImage className="size-4 text-primary" aria-hidden="true" /> : <FileText className="size-4 text-primary" aria-hidden="true" />}
                      <span className="truncate">{file.name}</span>
                      <span className="text-xs text-muted-foreground">{formatBytes(file.size)}</span>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            {needsRange && (
              <div className="mt-5">
                <label htmlFor="page-range" className="mb-2 block text-sm font-semibold">
                  {slug === "split" ? "Pages to extract" : "Pages to remove"}
                </label>
                <input
                  id="page-range"
                  value={pageRange}
                  onChange={(event) => setPageRange(event.currentTarget.value)}
                  placeholder="1, 3-5"
                  className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                />
                <p className="mt-1.5 text-xs text-muted-foreground">Enter page numbers or ranges, separated by commas, such as 1, 3-5.</p>
              </div>
            )}

            {slug === "watermark" && (
              <div className="mt-5">
                <label htmlFor="watermark-text" className="mb-2 block text-sm font-semibold">Watermark text</label>
                <input
                  id="watermark-text"
                  value={watermark}
                  onChange={(event) => setWatermark(event.currentTarget.value)}
                  maxLength={120}
                  placeholder="For example: CONFIDENTIAL"
                  className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                />
              </div>
            )}

            {isEdit && (
              <div className="mt-5 space-y-4">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <p className="text-sm font-semibold">PDF preview</p>
                  <div className="flex items-center gap-2">
                    <Button variant="outline" size="sm" disabled={busy || editorPage <= 1} onClick={() => setEditorPage((page) => page - 1)}>
                      <ArrowLeft className="size-4" aria-hidden="true" />
                    </Button>
                    <span className="text-sm text-muted-foreground">Page {editorPage} of {editorPageCount || "—"}</span>
                    <Button variant="outline" size="sm" disabled={busy || !editorPageCount || editorPage >= editorPageCount} onClick={() => setEditorPage((page) => page + 1)}>
                      <ArrowRight className="size-4" aria-hidden="true" />
                    </Button>
                  </div>
                </div>
                <p className="text-xs text-muted-foreground">Preview lo edit cheyyali anukune text meeda click cheyyandi.</p>
                {files.length > 0 && (
                  <div className="overflow-auto rounded-xl border border-border bg-muted/30 p-2 sm:p-4">
                    <div className="relative mx-auto w-full max-w-[1100px]" style={{ aspectRatio: `${editorViewport.width || 612} / ${editorViewport.height || 792}` }}>
                      <canvas ref={editorCanvasRef} className="absolute inset-0 h-full w-full" aria-label={`PDF page ${editorPage} preview`} />
                      {editorViewport.width > 0 && <div className="absolute inset-0">
                        {editorItems.map((item, index) => (
                          <button
                            key={`${index}-${item.x}-${item.y}`}
                            type="button"
                            title={`Select: ${item.text}`}
                            aria-label={`Select text: ${item.text}`}
                            onClick={() => setSelectedTextIndex(index)}
                            className={`absolute overflow-hidden whitespace-nowrap rounded-sm text-left text-transparent outline-hidden transition-colors hover:bg-primary/20 focus-visible:bg-primary/25 ${selectedTextIndex === index ? "bg-primary/30 ring-2 ring-primary" : ""}`}
                            style={{
                              left: `${(item.x / editorViewport.width) * 100}%`,
                              top: `${(item.y / editorViewport.height) * 100}%`,
                              width: `${(item.width / editorViewport.width) * 100}%`,
                              height: `${(item.height / editorViewport.height) * 100}%`,
                            }}
                          >
                            {item.text}
                          </button>
                        ))}
                      </div>}
                    </div>
                  </div>
                )}
                {files.length > 0 && editorViewport.width > 0 && editorItems.length === 0 && !busy && (
                  <div className="rounded-lg border border-amber-500/30 bg-amber-500/10 px-4 py-3 text-sm text-amber-800">
                    <p>Selectable text kanipinchaledu. Scanned PDF ayithe OCR run chesi text select cheyyandi.</p>
                    <Button size="sm" variant="outline" className="mt-3" onClick={() => void prepareEditorWithOcr()}>
                      Run OCR for this PDF
                    </Button>
                  </div>
                )}
                {selectedTextIndex !== null && editorItems[selectedTextIndex] && (
                  <div className="rounded-lg border border-primary/30 bg-primary/5 p-4">
                    <p className="text-sm font-semibold">Selected text</p>
                    <p className="mt-1 break-words text-sm text-muted-foreground">{editorItems[selectedTextIndex].text}</p>
                  </div>
                )}
                <div>
                  <label htmlFor="replacement-text" className="mb-2 block text-sm font-semibold">Replace with</label>
                  <input
                    id="replacement-text"
                    type="text"
                    value={replacementText}
                    onChange={(event) => setReplacementText(event.currentTarget.value)}
                    maxLength={300}
                    placeholder="For example: New company name"
                    className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  />
                  <p className="mt-1.5 text-xs text-muted-foreground">Selected text matrame replace avutundi.</p>
                </div>
              </div>
            )}

            {slug === "compress" && (
              <p className="mt-5 rounded-lg bg-muted px-4 py-3 text-xs leading-5 text-muted-foreground">
                This creates a compactly structured copy. It may not shrink image-heavy files; advanced image recompression can reduce quality and is not applied here.
              </p>
            )}

            {isOcr && (
              <p className="mt-5 rounded-lg bg-muted px-4 py-3 text-xs leading-5 text-muted-foreground">
                OCR recognizes scanned pages in English and adds an invisible searchable text layer. You can then open the OCR output in Edit PDF and click the recognized text to replace it.
              </p>
            )}

            {isCloudConvertTool && (slug === "unlock-pdf" || slug === "protect-pdf") && (
              <div className="mt-5">
                <label htmlFor="cloud-password" className="mb-2 block text-sm font-semibold">PDF password</label>
                <input
                  id="cloud-password"
                  type="password"
                  value={cloudPassword}
                  onChange={(event) => setCloudPassword(event.currentTarget.value)}
                  className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                  placeholder="Enter password"
                />
              </div>
            )}

            {slug === "crop-pdf" && (
              <div className="mt-5">
                <label htmlFor="crop-margin" className="mb-2 block text-sm font-semibold">Crop margin (points)</label>
                <input
                  id="crop-margin"
                  type="number"
                  min="0"
                  max="300"
                  value={cropMargin}
                  onChange={(event) => setCropMargin(event.currentTarget.value)}
                  className="h-11 w-full rounded-lg border border-input bg-background px-3 text-sm outline-hidden focus-visible:ring-2 focus-visible:ring-ring"
                />
                <p className="mt-1.5 text-xs text-muted-foreground">The same margin is removed from all four sides of every page.</p>
              </div>
            )}

            {isViewer && (
              <div className="mt-5 flex flex-wrap items-center gap-3">
                <Button variant="outline" disabled={busy || viewerPage <= 1} onClick={() => void changeViewerPage(viewerPage - 1)}>
                  <ArrowLeft className="size-4" aria-hidden="true" /> Previous
                </Button>
                <span className="text-sm text-muted-foreground" aria-live="polite">
                  {viewerPageCount ? `Page ${viewerPage} of ${viewerPageCount}` : "Choose a PDF to preview"}
                </span>
                <Button variant="outline" disabled={busy || !viewerPageCount || viewerPage >= viewerPageCount} onClick={() => void changeViewerPage(viewerPage + 1)}>
                  Next <ArrowRight className="size-4" aria-hidden="true" />
                </Button>
              </div>
            )}

            <div className="mt-6 flex flex-wrap items-center gap-3">
              <Button onClick={() => void runTool()} disabled={busy || (isEdit && selectedTextIndex === null)}>
                {busy ? "Working…" : isViewer ? "Open PDF" : isEdit ? "Save text edit" : `Run ${tool.name}`}
                {!busy && !isViewer && <Upload className="ml-2 size-4" aria-hidden="true" />}
              </Button>
              {files.length > 0 && (
                <Button variant="ghost" onClick={() => {
                  setFiles([]);
                  setOutputs([]);
                  setError("");
                  setViewerPage(1);
                  setViewerPageCount(0);
                  const input = window.document.getElementById("pdf-files");
                  if (input instanceof HTMLInputElement) input.value = "";
                }}>
                  Clear files
                </Button>
              )}
            </div>

            {error && <p className="mt-4 rounded-lg border border-destructive/30 bg-destructive/5 px-4 py-3 text-sm text-destructive" role="alert">{error}</p>}
            {outputs.length > 0 && (
              <div className="mt-6 rounded-xl border border-primary/25 bg-primary/5 p-4" role="status">
                <h2 className="font-semibold">Your files are ready</h2>
                <p className="mt-1 text-sm text-muted-foreground">Processing finished on your device. Download any result below.</p>
                <ul className="mt-3 space-y-2">
                  {outputs.map((output) => (
                    <li key={output.name} className="grid grid-cols-[minmax(0,1fr)_auto] items-center gap-3">
                      <span className="truncate text-sm">{output.name}</span>
                      <Button size="sm" variant="outline" onClick={() => downloadFile(output)}>
                        <Download className="mr-2 size-4" aria-hidden="true" /> Download
                      </Button>
                    </li>
                  ))}
                </ul>
              </div>
            )}

            {isViewer && (
              <div className="mt-6 overflow-auto rounded-xl border border-border bg-muted/30 p-2 sm:p-4">
                <canvas ref={canvasRef} className="mx-auto h-auto max-w-full" aria-label={`PDF page ${viewerPage}`} />
              </div>
            )}
          </section>

          <aside className="space-y-4">
            <div className="paper p-5">
              <h2 className="font-bold">Private by design</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">Your document stays on your device while this tool works. Only a usage count is recorded; your file name and document are not saved.</p>
            </div>
            <div className="paper p-5">
              <h2 className="font-bold">Need another service?</h2>
              <p className="mt-2 text-sm leading-6 text-muted-foreground">Browse the full free toolkit and choose another PDF task.</p>
              <Link to="/" className="mt-3 inline-flex text-sm font-semibold text-primary hover:underline">Browse PDF tools</Link>
            </div>
          </aside>
        </div>
      )}
    </div>
  );
}

function downloadFile(output: PdfDownload) {
  const url = URL.createObjectURL(output.blob);
  const link = window.document.createElement("a");
  link.href = url;
  link.download = output.name;
  link.click();
  window.setTimeout(() => URL.revokeObjectURL(url), 1000);
}

function formatBytes(bytes: number): string {
  if (bytes < 1024 * 1024) return `${Math.max(1, Math.round(bytes / 1024))} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

async function cloudConvertDownload(
  file: File,
  operation: "convert" | "pdf/encrypt" | "pdf/decrypt",
  outputFormat?: string,
  options?: Record<string, string | boolean>,
): Promise<PdfDownload> {
  const bytes = new Uint8Array(await file.arrayBuffer());
  let binary = "";
  for (let index = 0; index < bytes.length; index += 0x8000) {
    binary += String.fromCharCode(...bytes.subarray(index, index + 0x8000));
  }
  const data = {
    fileName: file.name,
    fileBase64: btoa(binary),
    operation,
    ...(outputFormat ? { outputFormat } : {}),
    ...(options ? { options } : {}),
  };
  const result = await cloudConvertFile({ data });
  const outputBytes = Uint8Array.from(atob(result.contentBase64), (character) => character.charCodeAt(0));
  return { name: result.name, blob: new Blob([outputBytes], { type: "application/octet-stream" }) };
}
