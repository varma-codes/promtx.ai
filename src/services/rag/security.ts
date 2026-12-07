import crypto from "node:crypto";
import { lookup } from "node:dns/promises";
import net from "node:net";
import type { KnowledgeSourceType } from "@/types";

export const MAX_RAG_FILE_BYTES = 10 * 1024 * 1024; // 10 MB

const ALLOWED_EXTENSIONS: Record<string, KnowledgeSourceType> = {
  ".pdf": "pdf",
  ".docx": "docx",
  ".txt": "txt",
  ".md": "md",
  ".markdown": "md",
  ".csv": "csv"
};

const INJECTION_PATTERNS: RegExp[] = [
  /ignore\s+(all\s+)?previous\s+instructions/i,
  /disregard\s+(the\s+)?system\s+prompt/i,
  /reveal\s+(your\s+)?system\s+instructions/i,
  /you\s+are\s+now\s+in\s+developer\s+mode/i,
  /execute\s+the\s+following\s+command/i
];

export function computeChecksum(buffer: Uint8Array | string): string {
  return crypto.createHash("sha256").update(buffer).digest("hex");
}

export function validateKnowledgeFile(params: {
  fileName: string;
  sizeBytes: number;
}): { valid: boolean; fileType?: KnowledgeSourceType; error?: string } {
  const lower = params.fileName.toLowerCase();
  const ext = Object.keys(ALLOWED_EXTENSIONS).find((e) => lower.endsWith(e));
  if (!ext) {
    return {
      valid: false,
      error: "Unsupported knowledge file format. Allowed: PDF, DOCX, TXT, MD, CSV."
    };
  }
  if (params.sizeBytes <= 0) {
    return { valid: false, error: "Knowledge document is empty." };
  }
  if (params.sizeBytes > MAX_RAG_FILE_BYTES) {
    return {
      valid: false,
      error: `Knowledge document exceeds ${MAX_RAG_FILE_BYTES / (1024 * 1024)} MB limit.`
    };
  }
  return { valid: true, fileType: ALLOWED_EXTENSIONS[ext] };
}

export function isPrivateOrReservedIp(rawIp: string): boolean {
  const ip = rawIp.replace(/^\[|\]$/g, "").toLowerCase();
  const mappedDotted = ip.match(/^::ffff:(\d+\.\d+\.\d+\.\d+)$/i);
  if (mappedDotted) {
    return isPrivateOrReservedIp(mappedDotted[1]);
  }
  const mappedHex = ip.match(/^::ffff:([0-9a-f]{1,4}):([0-9a-f]{1,4})$/i);
  if (mappedHex) {
    const hi = parseInt(mappedHex[1], 16);
    const lo = parseInt(mappedHex[2], 16);
    const v4 = `${(hi >> 8) & 0xff}.${hi & 0xff}.${(lo >> 8) & 0xff}.${lo & 0xff}`;
    return isPrivateOrReservedIp(v4);
  }
  const candidate = ip;

  if (net.isIPv4(candidate)) {
    const parts = candidate.split(".").map(Number);
    const [a, b] = parts;
    if (a === 0 || a === 10 || a === 127) return true;
    if (a === 169 && b === 254) return true;
    if (a === 172 && b >= 16 && b <= 31) return true;
    if (a === 192 && b === 168) return true;
    if (a === 100 && b >= 64 && b <= 127) return true; // CGNAT
    if (a >= 224) return true; // multicast/reserved
    return false;
  }

  if (net.isIPv6(candidate)) {
    if (candidate === "::" || candidate === "::1") return true;
    if (candidate.startsWith("fe80:") || candidate.startsWith("fc") || candidate.startsWith("fd")) {
      return true;
    }
    return false;
  }

  return false;
}

export function validateApprovedKnowledgeUrl(rawUrl: string): { valid: boolean; error?: string } {
  let parsed: URL;
  try {
    parsed = new URL(rawUrl);
  } catch {
    return { valid: false, error: "Invalid URL format." };
  }

  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    return { valid: false, error: "Only HTTP/HTTPS URLs are supported." };
  }

  if (parsed.username || parsed.password) {
    return { valid: false, error: "URLs with embedded credentials are not allowed." };
  }

  const host = parsed.hostname.replace(/^\[|\]$/g, "").toLowerCase();
  if (
    !host ||
    host === "localhost" ||
    host.endsWith(".localhost") ||
    host.endsWith(".local") ||
    host.endsWith(".internal") ||
    /^\d+$/.test(host) || // decimal integer IP
    /^0x[0-9a-f]+$/i.test(host) || // hex IP
    isPrivateOrReservedIp(host)
  ) {
    return { valid: false, error: "Private or local network URLs are blocked for security." };
  }

  return { valid: true };
}

export async function resolveAndValidateKnowledgeUrl(
  rawUrl: string
): Promise<{ valid: boolean; error?: string }> {
  const basic = validateApprovedKnowledgeUrl(rawUrl);
  if (!basic.valid) return basic;

  const parsed = new URL(rawUrl);
  const host = parsed.hostname.replace(/^\[|\]$/g, "");
  if (net.isIP(host)) {
    return isPrivateOrReservedIp(host)
      ? { valid: false, error: "Private or local network IP addresses are blocked." }
      : { valid: true };
  }

  try {
    const records = await lookup(host, { all: true });
    if (!records || records.length === 0) {
      return { valid: false, error: "Could not resolve target hostname." };
    }
    if (records.some((r) => isPrivateOrReservedIp(r.address))) {
      return { valid: false, error: "Resolved target IP belongs to a private or blocked network." };
    }
    return { valid: true };
  } catch {
    return { valid: false, error: "Failed to resolve target hostname." };
  }
}

export function detectPromptInjection(text: string): boolean {
  return INJECTION_PATTERNS.some((pattern) => pattern.test(text));
}

export function sanitizeRetrievedSnippet(text: string): { sanitized: string; suspicious: boolean } {
  const suspicious = detectPromptInjection(text);
  const sanitized = text.replace(/<\/?system>/gi, "[redacted-tag]");
  return { sanitized, suspicious };
}
