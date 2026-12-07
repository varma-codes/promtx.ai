import type { ChunkingMethod } from "@/types";

export interface ChunkingOptions {
  method: ChunkingMethod;
  chunkSize: number;
  chunkOverlap: number;
  minChunkSize: number;
  maxChunkSize: number;
}

export interface TextChunkOutput {
  chunkIndex: number;
  text: string;
  heading?: string;
}

function splitFixed(text: string, size: number, overlap: number): TextChunkOutput[] {
  const chunks: TextChunkOutput[] = [];
  const step = Math.max(1, size - overlap);
  let idx = 0;
  for (let start = 0; start < text.length; start += step) {
    const slice = text.slice(start, start + size).trim();
    if (slice) chunks.push({ chunkIndex: idx++, text: slice });
    if (start + size >= text.length) break;
  }
  return chunks;
}

function splitByHeading(text: string, maxSize: number, overlap: number): TextChunkOutput[] {
  const lines = text.split("\n");
  const sections: Array<{ heading?: string; body: string }> = [];
  let currentHeading: string | undefined;
  let currentLines: string[] = [];

  for (const line of lines) {
    const headingMatch = line.match(/^#{1,4}\s+(.+)$/);
    if (headingMatch) {
      if (currentLines.length > 0) {
        sections.push({ heading: currentHeading, body: currentLines.join("\n").trim() });
      }
      currentHeading = headingMatch[1].trim();
      currentLines = [line];
    } else {
      currentLines.push(line);
    }
  }
  if (currentLines.length > 0) {
    sections.push({ heading: currentHeading, body: currentLines.join("\n").trim() });
  }

  const out: TextChunkOutput[] = [];
  let idx = 0;
  for (const sec of sections) {
    if (!sec.body) continue;
    if (sec.body.length <= maxSize) {
      out.push({ chunkIndex: idx++, text: sec.body, heading: sec.heading });
    } else {
      for (const sub of splitFixed(sec.body, maxSize, overlap)) {
        out.push({ chunkIndex: idx++, text: sub.text, heading: sec.heading });
      }
    }
  }
  return out;
}

function splitByParagraph(text: string, targetSize: number, minSize: number): TextChunkOutput[] {
  const paragraphs = text.split(/\n\s*\n/).map((p) => p.trim()).filter(Boolean);
  const out: TextChunkOutput[] = [];
  let buffer = "";
  let idx = 0;

  for (const para of paragraphs) {
    if (buffer.length + para.length + 2 <= targetSize || buffer.length < minSize) {
      buffer = buffer ? `${buffer}\n\n${para}` : para;
    } else {
      out.push({ chunkIndex: idx++, text: buffer });
      buffer = para;
    }
  }
  if (buffer) out.push({ chunkIndex: idx++, text: buffer });
  return out;
}

export function chunkDocumentText(text: string, options: ChunkingOptions): TextChunkOutput[] {
  const clean = text.trim();
  if (!clean) return [];

  const targetSize = Math.min(options.maxChunkSize, Math.max(options.minChunkSize, options.chunkSize));
  const overlap = Math.min(Math.floor(targetSize / 2), Math.max(0, options.chunkOverlap));

  switch (options.method) {
    case "fixed":
      return splitFixed(clean, targetSize, overlap);
    case "paragraph":
    case "semantic":
      return splitByParagraph(clean, targetSize, options.minChunkSize);
    case "heading":
    case "recursive":
    default:
      return splitByHeading(clean, targetSize, overlap);
  }
}
