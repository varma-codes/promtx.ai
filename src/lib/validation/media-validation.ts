export const ALLOWED_IMAGE_MIME_TYPES = ["image/png", "image/jpeg", "image/webp"] as const;
export const MAX_IMAGE_BYTES = 5 * 1024 * 1024; // 5 MB

export const ALLOWED_AUDIO_MIME_TYPES = [
  "audio/webm",
  "audio/mp4",
  "audio/mpeg",
  "audio/wav",
  "audio/ogg"
] as const;
export const MAX_AUDIO_BYTES = 15 * 1024 * 1024; // 15 MB

export interface FileValidationResult {
  valid: boolean;
  error?: string;
}

export function hasValidImageMagicBytes(bytes: Uint8Array, mimeType: string): boolean {
  if (bytes.length < 12) return false;
  if (mimeType === "image/png") {
    return bytes[0] === 0x89 && bytes[1] === 0x50 && bytes[2] === 0x4e && bytes[3] === 0x47;
  }
  if (mimeType === "image/jpeg") {
    return bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff;
  }
  if (mimeType === "image/webp") {
    const riff = String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]);
    const webp = String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]);
    return riff === "RIFF" && webp === "WEBP";
  }
  return false;
}

export function validateImageUpload(params: {
  mimeType: string;
  sizeBytes: number;
  bytes?: Uint8Array;
}): FileValidationResult {
  if (!ALLOWED_IMAGE_MIME_TYPES.includes(params.mimeType as (typeof ALLOWED_IMAGE_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: "Unsupported image format. Upload PNG, JPG, JPEG, or WEBP."
    };
  }
  if (params.sizeBytes <= 0) {
    return { valid: false, error: "Uploaded image file is empty." };
  }
  if (params.sizeBytes > MAX_IMAGE_BYTES) {
    return {
      valid: false,
      error: `Image exceeds maximum size of ${MAX_IMAGE_BYTES / (1024 * 1024)} MB.`
    };
  }
  if (params.bytes && !hasValidImageMagicBytes(params.bytes, params.mimeType)) {
    return {
      valid: false,
      error: "File content does not match the declared image format."
    };
  }
  return { valid: true };
}

export function validateAudioUpload(params: {
  mimeType: string;
  sizeBytes: number;
}): FileValidationResult {
  const baseMime = params.mimeType.split(";")[0].trim().toLowerCase();
  if (!ALLOWED_AUDIO_MIME_TYPES.includes(baseMime as (typeof ALLOWED_AUDIO_MIME_TYPES)[number])) {
    return {
      valid: false,
      error: "Unsupported audio format. Use WEBM, MP4, MP3, WAV, or OGG."
    };
  }
  if (params.sizeBytes <= 0) {
    return { valid: false, error: "Uploaded audio recording is empty." };
  }
  if (params.sizeBytes > MAX_AUDIO_BYTES) {
    return {
      valid: false,
      error: `Audio file exceeds maximum size of ${MAX_AUDIO_BYTES / (1024 * 1024)} MB.`
    };
  }
  return { valid: true };
}
