import { describe, expect, it } from "vitest";
import { PDFDocument } from "pdf-lib";
import { deletePdfPages, extractPdfPages, parsePageRange } from "@/lib/pdf-browser";

describe("PDF page selection", () => {
  it("parses single pages and ranges without duplicates", () => {
    expect(parsePageRange("1, 3-4, 3", 5)).toEqual([0, 2, 3]);
  });

  it("rejects malformed or out-of-range selections", () => {
    expect(() => parsePageRange("2-1", 4)).toThrow("Choose page numbers from 1 to 4.");
    expect(() => parsePageRange("1, 5", 4)).toThrow("Choose page numbers from 1 to 4.");
  });

  it("extracts requested pages and refuses to delete every page", async () => {
    const source = await PDFDocument.create();
    source.addPage();
    source.addPage();
    source.addPage();
    const data = new Uint8Array(await source.save());

    const extracted = await extractPdfPages(data, "1, 3");
    const extractedDocument = await PDFDocument.load(extracted);
    expect(extractedDocument.getPageCount()).toBe(2);

    await expect(deletePdfPages(data, "1-3")).rejects.toThrow("A PDF must keep at least one page.");
    const remaining = await deletePdfPages(data, "2");
    expect((await PDFDocument.load(remaining)).getPageCount()).toBe(2);
  });
});