export const MAX_UPLOAD_BYTES = 10 * 1024 * 1024;

const ALLOWED = ["image/jpeg", "image/png", "image/webp", "application/pdf"] as const;
export type AllowedMime = (typeof ALLOWED)[number];

export function detectAllowedFile(bytes: Uint8Array): AllowedMime | null {
  if (bytes.length >= 3 && bytes[0] === 0xff && bytes[1] === 0xd8 && bytes[2] === 0xff) return "image/jpeg";
  if (
    bytes.length >= 8 &&
    bytes[0] === 0x89 &&
    bytes[1] === 0x50 &&
    bytes[2] === 0x4e &&
    bytes[3] === 0x47 &&
    bytes[4] === 0x0d &&
    bytes[5] === 0x0a &&
    bytes[6] === 0x1a &&
    bytes[7] === 0x0a
  ) {
    return "image/png";
  }
  if (
    bytes.length >= 12 &&
    String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3]) === "RIFF" &&
    String.fromCharCode(bytes[8], bytes[9], bytes[10], bytes[11]) === "WEBP"
  ) {
    return "image/webp";
  }
  if (bytes.length >= 5 && String.fromCharCode(bytes[0], bytes[1], bytes[2], bytes[3], bytes[4]) === "%PDF-") {
    return "application/pdf";
  }
  return null;
}

export function assertUpload(bytes: Uint8Array): AllowedMime {
  if (bytes.byteLength > MAX_UPLOAD_BYTES) {
    throw new Error("Files must be 10 MB or smaller.");
  }
  const mime = detectAllowedFile(bytes);
  if (!mime) {
    throw new Error("Upload a JPG, PNG, WEBP, or PDF file.");
  }
  return mime;
}
