export type PdfDownload = { name: string; blob: Blob };

export class PdfToolError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PdfToolError";
  }
}

export function parsePageRange(value: string, pageCount: number): number[] {
  if (!Number.isInteger(pageCount) || pageCount < 1) {
    throw new PdfToolError("This PDF does not contain any pages.");
  }

  const pages = new Set<number>();
  const parts = value.split(",").map((part) => part.trim());
  if (!parts.length || parts.some((part) => !part)) {
    throw new PdfToolError("Enter pages like 1, 3-5.");
  }

  for (const part of parts) {
    const match = /^(\d+)(?:\s*-\s*(\d+))?$/.exec(part);
    const first = Number(match?.[1]);
    const last = Number(match?.[2] ?? match?.[1]);
    if (!match || !Number.isInteger(first) || !Number.isInteger(last) || first < 1 || last < first || last > pageCount) {
      throw new PdfToolError(`Choose page numbers from 1 to ${pageCount}.`);
    }
    for (let page = first; page <= last; page += 1) pages.add(page - 1);
  }

  return [...pages].sort((left, right) => left - right);
}

function bytesToBlob(bytes: Uint8Array, type: string): Blob {
  const copy = new Uint8Array(bytes.byteLength);
  copy.set(bytes);
  return new Blob([copy.buffer as ArrayBuffer], { type });
}

function fileStem(name: string): string {
  return name.replace(/\.[^.]+$/, "").replace(/[^a-zA-Z0-9._-]+/g, "-").slice(0, 80) || "document";
}

function pdfDownload(bytes: Uint8Array, name: string): PdfDownload {
  return { name, blob: bytesToBlob(bytes, "application/pdf") };
}

async function loadPdfJs() {
  const [pdfjs, worker] = await Promise.all([
    import("pdfjs-dist"),
    import("pdfjs-dist/build/pdf.worker.min.mjs?url"),
  ]);
  pdfjs.GlobalWorkerOptions.workerSrc = worker.default;
  return pdfjs;
}

export async function extractPdfPages(data: Uint8Array, range: string): Promise<Uint8Array> {
  const { PDFDocument } = await import("pdf-lib");
  const source = await PDFDocument.load(data);
  const indices = parsePageRange(range, source.getPageCount());
  const output = await PDFDocument.create();
  const pages = await output.copyPages(source, indices);
  for (const page of pages) output.addPage(page);
  return output.save({ useObjectStreams: true });
}

export async function deletePdfPages(data: Uint8Array, range: string): Promise<Uint8Array> {
  const { PDFDocument } = await import("pdf-lib");
  const document = await PDFDocument.load(data);
  const indices = parsePageRange(range, document.getPageCount());
  if (indices.length >= document.getPageCount()) {
    throw new PdfToolError("A PDF must keep at least one page.");
  }
  for (const index of indices.reverse()) document.removePage(index);
  return document.save({ useObjectStreams: true });
}

export async function renderPdfPage(file: File, pageNumber: number, canvas: HTMLCanvasElement): Promise<number> {
  const pdfjs = await loadPdfJs();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const document = await task.promise;
    if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > document.numPages) {
      throw new PdfToolError("That page is not in this PDF.");
    }
    const page = await document.getPage(pageNumber);
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = Math.min(1.5, 1100 / baseViewport.width);
    const viewport = page.getViewport({ scale });
    const context = canvas.getContext("2d");
    if (!context) throw new PdfToolError("Your browser could not open the PDF preview.");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await page.render({ canvas, canvasContext: context, viewport }).promise;
    page.cleanup();
    return document.numPages;
  } finally {
    await task.destroy();
  }
}

export type PdfTextLayoutItem = {
  text: string;
  x: number;
  y: number;
  width: number;
  height: number;
};

export async function renderPdfEditorPage(
  file: File,
  pageNumber: number,
  canvas: HTMLCanvasElement,
): Promise<{ pageCount: number; width: number; height: number; items: PdfTextLayoutItem[] }> {
  const pdfjs = await loadPdfJs();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const document = await task.promise;
    if (!Number.isInteger(pageNumber) || pageNumber < 1 || pageNumber > document.numPages) {
      throw new PdfToolError("That page is not in this PDF.");
    }
    const page = await document.getPage(pageNumber);
    const baseViewport = page.getViewport({ scale: 1 });
    const scale = Math.min(1.5, 1100 / baseViewport.width);
    const viewport = page.getViewport({ scale });
    const context = canvas.getContext("2d");
    if (!context) throw new PdfToolError("Your browser could not open the PDF preview.");
    canvas.width = Math.ceil(viewport.width);
    canvas.height = Math.ceil(viewport.height);
    await page.render({ canvas, canvasContext: context, viewport }).promise;

    const textContent = await page.getTextContent();
    const items = textContent.items.flatMap((rawItem) => {
      const item = rawItem as { str?: string; transform?: number[]; width?: number; height?: number };
      if (!item.str?.trim() || !item.transform || item.transform.length < 6) return [];
      const transformed = pdfjs.Util.transform(viewport.transform, item.transform);
      const height = Math.max(Math.abs(item.height ?? 0) * scale, Math.abs(transformed[3] ?? 0), 10);
      return [{
        text: item.str,
        x: transformed[4] ?? 0,
        y: (transformed[5] ?? 0) - height,
        width: Math.max((item.width ?? 0) * scale, 8),
        height,
      }];
    });
    page.cleanup();
    return { pageCount: document.numPages, width: canvas.width, height: canvas.height, items };
  } finally {
    await task.destroy();
  }
}

export async function renderPdfToImages(file: File): Promise<PdfDownload[]> {
  const pdfjs = await loadPdfJs();
  const task = pdfjs.getDocument({ data: new Uint8Array(await file.arrayBuffer()) });
  try {
    const document = await task.promise;
    if (document.numPages > 100) throw new PdfToolError("For browser safety, export PDFs with up to 100 pages at a time.");
    const outputs: PdfDownload[] = [];
    const canvas = window.document.createElement("canvas");
    const stem = fileStem(file.name);
    for (let pageNumber = 1; pageNumber <= document.numPages; pageNumber += 1) {
      const page = await document.getPage(pageNumber);
      const viewport = page.getViewport({ scale: 1.5 });
      const context = canvas.getContext("2d");
      if (!context) throw new PdfToolError("Your browser could not export these pages as images.");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await page.render({ canvas, canvasContext: context, viewport }).promise;
      const blob = await new Promise<Blob>((resolve, reject) => {
        canvas.toBlob((result) => {
          if (result) resolve(result);
          else reject(new PdfToolError("Your browser could not create an image for this page."));
        }, "image/png");
      });
      outputs.push({ name: `${stem}-page-${pageNumber}.png`, blob });
      page.cleanup();
    }
    return outputs;
  } finally {
    await task.destroy();
  }
}

export async function ocrPdf(file: File): Promise<PdfDownload> {
  const [{ PDFDocument, StandardFonts, rgb }, { createWorker }] = await Promise.all([
    import("pdf-lib"),
    import("tesseract.js"),
  ]);
  const pdfjs = await loadPdfJs();
  const sourceBytes = new Uint8Array(await file.arrayBuffer());
  const document = await PDFDocument.load(sourceBytes);
  const task = pdfjs.getDocument({ data: sourceBytes });
  const worker = await createWorker("eng");

  try {
    const pdf = await task.promise;
    if (pdf.numPages > 20) throw new PdfToolError("OCR supports PDFs with up to 20 pages at a time.");
    const font = await document.embedFont(StandardFonts.Helvetica);
    const canvas = window.document.createElement("canvas");

    for (let pageNumber = 1; pageNumber <= pdf.numPages; pageNumber += 1) {
      const sourcePage = await pdf.getPage(pageNumber);
      const baseViewport = sourcePage.getViewport({ scale: 1 });
      const scale = Math.min(2, 1600 / baseViewport.width);
      const viewport = sourcePage.getViewport({ scale });
      const context = canvas.getContext("2d");
      if (!context) throw new PdfToolError("Your browser could not prepare this PDF for OCR.");
      canvas.width = Math.ceil(viewport.width);
      canvas.height = Math.ceil(viewport.height);
      await sourcePage.render({ canvas, canvasContext: context, viewport }).promise;

      const result = await worker.recognize(canvas);
      const outputPage = document.getPage(pageNumber - 1);
      const { width: pageWidth, height: pageHeight } = outputPage.getSize();
      const scaleX = pageWidth / canvas.width;
      const scaleY = pageHeight / canvas.height;
      const words = ((result.data as unknown as { words?: unknown[] }).words ?? []) as Array<{
        text?: string;
        bbox?: { x0: number; y0: number; x1: number; y1: number };
      }>;

      for (const word of words) {
        const text = word.text?.trim();
        const bbox = word.bbox;
        if (!text || !bbox) continue;
        const fontSize = Math.max(6, Math.min(36, (bbox.y1 - bbox.y0) * scaleY));
        outputPage.drawText(text, {
          x: bbox.x0 * scaleX,
          y: pageHeight - bbox.y1 * scaleY,
          size: fontSize,
          font,
          color: rgb(0, 0, 0),
          opacity: 0.001,
        });
      }
      if (!words.length && result.data.text?.trim()) {
        const fallbackLines = result.data.text.split(/\r?\n/).map((line) => line.trim()).filter(Boolean).slice(0, 200);
        fallbackLines.forEach((line, index) => {
          outputPage.drawText(line.slice(0, 180), {
            x: 12,
            y: pageHeight - 18 - index * 9,
            size: 7,
            font,
            color: rgb(0, 0, 0),
            opacity: 0.001,
          });
        });
      }
      sourcePage.cleanup();
    }
  } finally {
    await worker.terminate();
    await task.destroy();
  }

  return pdfDownload(await document.save({ useObjectStreams: true }), `${fileStem(file.name)}-ocr.pdf`);
}

export async function mergePdfs(files: File[]): Promise<PdfDownload> {
  if (files.length < 2) throw new PdfToolError("Choose at least two PDF files to merge.");
  const { PDFDocument } = await import("pdf-lib");
  const output = await PDFDocument.create();
  for (const file of files) {
    const source = await PDFDocument.load(new Uint8Array(await file.arrayBuffer()));
    const indices = Array.from({ length: source.getPageCount() }, (_, index) => index);
    const pages = await output.copyPages(source, indices);
    for (const page of pages) output.addPage(page);
  }
  return pdfDownload(await output.save({ useObjectStreams: true }), "merged.pdf");
}

export async function splitPdf(file: File, range: string): Promise<PdfDownload> {
  const bytes = await extractPdfPages(new Uint8Array(await file.arrayBuffer()), range);
  return pdfDownload(bytes, `${fileStem(file.name)}-pages.pdf`);
}

export async function removePdfPages(file: File, range: string): Promise<PdfDownload> {
  const bytes = await deletePdfPages(new Uint8Array(await file.arrayBuffer()), range);
  return pdfDownload(bytes, `${fileStem(file.name)}-edited.pdf`);
}

export async function rotatePdf(file: File): Promise<PdfDownload> {
  const { PDFDocument, degrees } = await import("pdf-lib");
  const document = await PDFDocument.load(new Uint8Array(await file.arrayBuffer()));
  for (const page of document.getPages()) {
    page.setRotation(degrees((page.getRotation().angle + 90) % 360));
  }
  return pdfDownload(await document.save({ useObjectStreams: true }), `${fileStem(file.name)}-rotated.pdf`);
}

export async function cropPdf(file: File, margin: number): Promise<PdfDownload> {
  if (!Number.isFinite(margin) || margin < 0 || margin > 300) throw new PdfToolError("Enter a crop margin from 0 to 300 points.");
  const { PDFDocument } = await import("pdf-lib");
  const document = await PDFDocument.load(new Uint8Array(await file.arrayBuffer()));
  for (const page of document.getPages()) {
    const { width, height } = page.getSize();
    const horizontal = Math.min(margin, Math.max(0, (width - 20) / 2));
    const vertical = Math.min(margin, Math.max(0, (height - 20) / 2));
    page.setCropBox(horizontal, vertical, width - horizontal * 2, height - vertical * 2);
  }
  return pdfDownload(await document.save({ useObjectStreams: true }), `${fileStem(file.name)}-cropped.pdf`);
}

export async function optimizePdf(file: File): Promise<PdfDownload> {
  const { PDFDocument } = await import("pdf-lib");
  const document = await PDFDocument.load(new Uint8Array(await file.arrayBuffer()));
  const bytes = await document.save({ useObjectStreams: true, objectsPerTick: 50 });
  return pdfDownload(bytes, `${fileStem(file.name)}-optimized.pdf`);
}

export async function imagesToPdf(files: File[]): Promise<PdfDownload> {
  if (!files.length) throw new PdfToolError("Choose one or more JPG or PNG images.");
  const { PDFDocument } = await import("pdf-lib");
  const document = await PDFDocument.create();
  for (const file of files) {
    const data = new Uint8Array(await file.arrayBuffer());
    const isJpeg = file.type === "image/jpeg" || /\.jpe?g$/i.test(file.name);
    const image = isJpeg ? await document.embedJpg(data) : await document.embedPng(data);
    const pageWidth = 595.28;
    const pageHeight = 841.89;
    const scale = Math.min(pageWidth / image.width, pageHeight / image.height, 1);
    const width = image.width * scale;
    const height = image.height * scale;
    const page = document.addPage([pageWidth, pageHeight]);
    page.drawImage(image, {
      x: (pageWidth - width) / 2,
      y: (pageHeight - height) / 2,
      width,
      height,
    });
  }
  return pdfDownload(await document.save({ useObjectStreams: true }), "images.pdf");
}

export async function addWatermark(file: File, text: string): Promise<PdfDownload> {
  const label = text.trim();
  if (!label || label.length > 120) throw new PdfToolError("Enter a watermark up to 120 characters.");
  const { PDFDocument, StandardFonts, degrees, rgb } = await import("pdf-lib");
  const document = await PDFDocument.load(new Uint8Array(await file.arrayBuffer()));
  const font = await document.embedFont(StandardFonts.Helvetica);
  for (const page of document.getPages()) {
    const { width, height } = page.getSize();
    const fontSize = Math.min(42, Math.max(12, (width * 0.72) / Math.max(font.widthOfTextAtSize(label, 1), 1)));
    const textWidth = font.widthOfTextAtSize(label, fontSize);
    page.drawText(label, {
      x: Math.max(12, (width - textWidth) / 2),
      y: height / 2,
      size: fontSize,
      font,
      color: rgb(0.42, 0.42, 0.42),
      opacity: 0.28,
      rotate: degrees(-35),
    });
  }
  return pdfDownload(await document.save({ useObjectStreams: true }), `${fileStem(file.name)}-watermarked.pdf`);
}

export async function editPdf(file: File, text: string, pageNumber: number): Promise<PdfDownload> {
  const label = text.trim();
  if (!label || label.length > 500) throw new PdfToolError("Enter text up to 500 characters.");
  if (!Number.isInteger(pageNumber) || pageNumber < 1) throw new PdfToolError("Enter a valid page number.");

  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const document = await PDFDocument.load(new Uint8Array(await file.arrayBuffer()));
  if (pageNumber > document.getPageCount()) {
    throw new PdfToolError(`Choose a page number from 1 to ${document.getPageCount()}.`);
  }

  const page = document.getPage(pageNumber - 1);
  const font = await document.embedFont(StandardFonts.Helvetica);
  const { width, height } = page.getSize();
  const size = Math.min(24, Math.max(10, width / 25));
  const lineHeight = size * 1.25;
  const lines = label.split(/\r?\n/).slice(0, 12);
  const x = 36;
  const y = height - 48;

  lines.forEach((line, index) => {
    page.drawText(line.slice(0, 140), {
      x,
      y: y - index * lineHeight,
      size,
      font,
      color: rgb(0.08, 0.08, 0.08),
      maxWidth: Math.max(120, width - x * 2),
      lineHeight,
    });
  });

  return pdfDownload(await document.save({ useObjectStreams: true }), `${fileStem(file.name)}-edited.pdf`);
}

export async function replacePdfText(
  file: File,
  findText: string,
  replacement: string,
  targetPageNumber?: number,
  occurrenceIndex?: number,
): Promise<PdfDownload> {
  const needle = findText.trim();
  const replacementText = replacement.trim();
  if (!needle || needle.length > 300) throw new PdfToolError("Enter text to find, up to 300 characters.");
  if (!replacementText || replacementText.length > 300) throw new PdfToolError("Enter replacement text, up to 300 characters.");
  if (replacementText.includes("\n")) throw new PdfToolError("Replacement text must fit on one line.");

  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const pdfjs = await loadPdfJs();
  const sourceBytes = new Uint8Array(await file.arrayBuffer());
  const document = await PDFDocument.load(sourceBytes);
  const task = pdfjs.getDocument({ data: sourceBytes });
  let replacements = 0;

  try {
    const pdf = await task.promise;
    const font = await document.embedFont(StandardFonts.Helvetica);
    for (let currentPageNumber = 1; currentPageNumber <= pdf.numPages; currentPageNumber += 1) {
      const pdfPage = await pdf.getPage(currentPageNumber);
      const textContent = await pdfPage.getTextContent();
      const outputPage = document.getPage(currentPageNumber - 1);
      const { height: pageHeight } = outputPage.getSize();
      let pageMatches = 0;

      for (const rawItem of textContent.items) {
        const item = rawItem as { str?: string; transform?: number[]; width?: number; height?: number };
        const value = item.str?.trim();
        const transform = item.transform;
        if (!value || !transform || transform.length < 6 || value !== needle) continue;
        if (targetPageNumber !== undefined && targetPageNumber !== currentPageNumber) continue;
        const matchIndex = pageMatches;
        pageMatches += 1;
        if (targetPageNumber !== undefined && occurrenceIndex !== undefined && matchIndex !== occurrenceIndex) continue;

        const fontSize = Math.min(48, Math.max(8, Math.hypot(transform[0] ?? 12, transform[1] ?? 0)));
        const x = transform[4] ?? 0;
        const baseline = transform[5] ?? pageHeight / 2;
        const replacementWidth = font.widthOfTextAtSize(replacementText, fontSize);
        const originalWidth = item.width ?? font.widthOfTextAtSize(value, fontSize);
        const boxWidth = Math.max(originalWidth, replacementWidth) + 6;

        outputPage.drawRectangle({
          x: x - 2,
          y: baseline - fontSize * 0.3,
          width: boxWidth,
          height: fontSize * 1.25,
          color: rgb(1, 1, 1),
        });
        outputPage.drawText(replacementText, {
          x,
          y: baseline,
          size: fontSize,
          font,
          color: rgb(0.08, 0.08, 0.08),
        });
        replacements += 1;
      }
      pdfPage.cleanup();
    }
  } finally {
    await task.destroy();
  }

  if (!replacements) throw new PdfToolError(`Could not find “${needle}” as a text span in this PDF.`);
  return pdfDownload(await document.save({ useObjectStreams: true }), `${fileStem(file.name)}-edited.pdf`);
}

export async function addPageNumbers(file: File): Promise<PdfDownload> {
  const { PDFDocument, StandardFonts, rgb } = await import("pdf-lib");
  const document = await PDFDocument.load(new Uint8Array(await file.arrayBuffer()));
  const font = await document.embedFont(StandardFonts.Helvetica);
  document.getPages().forEach((page, index) => {
    const { width } = page.getSize();
    const label = String(index + 1);
    const size = 10;
    page.drawText(label, {
      x: (width - font.widthOfTextAtSize(label, size)) / 2,
      y: 22,
      size,
      font,
      color: rgb(0.25, 0.25, 0.25),
    });
  });
  return pdfDownload(await document.save({ useObjectStreams: true }), `${fileStem(file.name)}-numbered.pdf`);
}
