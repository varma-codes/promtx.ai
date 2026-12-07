import zlib from "node:zlib";
import type { KnowledgeSourceType } from "@/types";

export interface ParsedDocumentResult {
  text: string;
  pageCount?: number;
  warnings: string[];
  requiresOcr?: boolean;
}

export function normalizeExtractedText(raw: string): string {
  return raw
    .replace(/\r\n/g, "\n")
    .replace(/\u0000/g, "")
    .replace(/[ \t]+\n/g, "\n")
    .replace(/\n{3,}/g, "\n\n")
    .trim();
}

function extractTextFromPdfBuffer(bytes: Uint8Array): ParsedDocumentResult {
  const latin = Buffer.from(bytes).toString("latin1");
  if (!latin.startsWith("%PDF-")) {
    throw new Error("Corrupted or invalid PDF header.");
  }

  // Extract readable text operators (Tj / TJ) from uncompressed or standard PDF streams
  const textMatches: string[] = [];
  const parenRegex = /\(([^()\\]{2,200})\)\s*Tj/g;
  let m: RegExpExecArray | null;
  while ((m = parenRegex.exec(latin)) !== null) {
    textMatches.push(m[1]);
  }

  const pageMatches = latin.match(/\/Type\s*\/Page\b/g);
  const extracted = normalizeExtractedText(textMatches.join(" "));

  if (!extracted) {
    return {
      text: "",
      pageCount: pageMatches?.length || 1,
      requiresOcr: true,
      warnings: [
        "No extractable text layer found in PDF. This PDF may be scanned/image-only and requires an OCR provider."
      ]
    };
  }

  return {
    text: extracted,
    pageCount: pageMatches?.length || 1,
    warnings: []
  };
}

function extractTextFromDocxBuffer(bytes: Uint8Array): ParsedDocumentResult {
  const buf = Buffer.from(bytes);
  if (buf.length < 4 || buf[0] !== 0x50 || buf[1] !== 0x4b) {
    throw new Error("Corrupted or invalid DOCX archive.");
  }

  // Scan ZIP local file headers (0x04034b50) for word/document.xml
  let offset = 0;
  while (offset + 30 < buf.length) {
    if (buf.readUInt32LE(offset) !== 0x04034b50) {
      offset++;
      continue;
    }
    const compression = buf.readUInt16LE(offset + 8);
    const compressedSize = buf.readUInt32LE(offset + 18);
    const fileNameLen = buf.readUInt16LE(offset + 26);
    const extraLen = buf.readUInt16LE(offset + 28);
    const nameStart = offset + 30;
    const fileName = buf.toString("utf8", nameStart, nameStart + fileNameLen);
    const dataStart = nameStart + fileNameLen + extraLen;

    if (fileName === "word/document.xml") {
      const slice = buf.subarray(dataStart, dataStart + compressedSize);
      const xmlBuf = compression === 8 ? zlib.inflateRawSync(slice) : slice;
      const xml = xmlBuf.toString("utf8");
      const text = normalizeExtractedText(
        xml
          .replace(/<\/w:p>/g, "\n")
          .replace(/<[^>]+>/g, " ")
          .replace(/&amp;/g, "&")
          .replace(/&lt;/g, "<")
          .replace(/&gt;/g, ">")
      );
      if (!text) throw new Error("DOCX document contains no readable text.");
      return { text, warnings: [] };
    }
    offset = dataStart + Math.max(1, compressedSize);
  }

  throw new Error("word/document.xml not found in DOCX archive.");
}

export function extractTextFromHtml(html: string): string {
  const stripped = html
    .replace(/<script[\s\S]*?<\/script>/gi, " ")
    .replace(/<style[\s\S]*?<\/style>/gi, " ")
    .replace(/<\/(p|div|h[1-6]|li|tr)>/gi, "\n")
    .replace(/<[^>]+>/g, " ")
    .replace(/&nbsp;/g, " ")
    .replace(/&amp;/g, "&");
  return normalizeExtractedText(stripped);
}

export function parseDocumentContent(params: {
  fileType: KnowledgeSourceType;
  bytes?: Uint8Array;
  rawText?: string;
}): ParsedDocumentResult {
  if (params.fileType === "txt" || params.fileType === "md" || params.fileType === "manual") {
    const text = normalizeExtractedText(
      params.rawText ?? Buffer.from(params.bytes || new Uint8Array()).toString("utf8")
    );
    if (!text) throw new Error("Document is empty.");
    return { text, warnings: [] };
  }

  if (params.fileType === "csv") {
    const raw = params.rawText ?? Buffer.from(params.bytes || new Uint8Array()).toString("utf8");
    const lines = normalizeExtractedText(raw).split("\n").filter(Boolean);
    if (lines.length === 0) throw new Error("CSV file is empty.");
    const headers = lines[0].split(",").map((h) => h.trim());
    const rows = lines.slice(1).map((line) => {
      const cols = line.split(",");
      return headers.map((h, i) => `${h}: ${(cols[i] || "").trim()}`).join(" | ");
    });
    return { text: rows.join("\n") || lines[0], warnings: [] };
  }

  if (params.fileType === "url") {
    const html = params.rawText || "";
    const text = extractTextFromHtml(html);
    if (!text) throw new Error("No readable text extracted from webpage.");
    return { text, warnings: [] };
  }

  if (params.fileType === "pdf") {
    if (!params.bytes) throw new Error("PDF bytes required.");
    return extractTextFromPdfBuffer(params.bytes);
  }

  if (params.fileType === "docx") {
    if (!params.bytes) throw new Error("DOCX bytes required.");
    return extractTextFromDocxBuffer(params.bytes);
  }

  throw new Error(`Unsupported source type: ${params.fileType}`);
}
