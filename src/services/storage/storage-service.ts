import { getServerEnv } from "@/config/env";
import { createSupabaseServerClient } from "@/lib/supabase/server";

export type StorageBucket = "avatars" | "rag-documents" | "temp-media";

export interface StorageUploadInput {
  bucket: StorageBucket;
  userId: string;
  fileName: string;
  contentType: string;
  bytes: Uint8Array;
  maxSizeBytes: number;
}

export function buildUserScopedPath(userId: string, fileName: string): string {
  const safeName = fileName.replace(/\.+/g, ".").replace(/[^a-zA-Z0-9._-]/g, "_").replace(/\.\./g, "_");
  return `${userId}/${Date.now()}_${safeName}`;
}

export async function uploadPrivateFile(input: StorageUploadInput): Promise<{ path: string }> {
  if (input.bytes.byteLength <= 0 || input.bytes.byteLength > input.maxSizeBytes) {
    throw new Error(`File size must be between 1 byte and ${input.maxSizeBytes} bytes.`);
  }

  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    throw new Error("Supabase Storage is not configured in .env.local.");
  }

  const supabase = createSupabaseServerClient();
  const path = buildUserScopedPath(input.userId, input.fileName);
  const { error } = await supabase.storage.from(input.bucket).upload(path, input.bytes, {
    contentType: input.contentType,
    upsert: false
  });

  if (error) {
    throw new Error(`Storage upload failed: ${error.message}`);
  }
  return { path };
}

export async function createSignedAccessUrl(
  bucket: StorageBucket,
  path: string,
  expiresInSeconds = 300
): Promise<string> {
  const env = getServerEnv();
  if (!env.NEXT_PUBLIC_SUPABASE_URL || !env.NEXT_PUBLIC_SUPABASE_ANON_KEY) {
    throw new Error("Supabase Storage is not configured.");
  }
  const supabase = createSupabaseServerClient();
  const { data, error } = await supabase.storage
    .from(bucket)
    .createSignedUrl(path, expiresInSeconds);
  if (error || !data?.signedUrl) {
    throw new Error(error?.message || "Could not generate signed URL.");
  }
  return data.signedUrl;
}
