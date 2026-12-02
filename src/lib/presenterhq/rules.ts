export const MAX_MEDIA_BYTES = 50 * 1024 * 1024;
export const SUPPORTED_MEDIA = [
  "image/jpeg",
  "image/png",
  "image/webp",
  "audio/mpeg",
  "audio/wav",
  "audio/mp4",
  "video/mp4",
  "application/pdf",
  "text/vtt",
];
export function validateMedia(type: string, size: number) {
  if (!SUPPORTED_MEDIA.includes(type)) return "This file type is not supported.";
  if (size <= 0 || size > MAX_MEDIA_BYTES) return "Choose a nonempty file up to 50 MB.";
  return null;
}
export function invitationStatus(
  inv: { revoked_at: string | null; accepted_at: string | null; expires_at: string },
  now: number,
) {
  if (inv.revoked_at) return "Revoked";
  if (inv.accepted_at) return "Accepted";
  return Date.parse(inv.expires_at) <= now ? "Expired" : "Pending";
}
export function canManage(role: string | undefined) {
  return role === "owner" || role === "admin";
}
export function safeNext(value: unknown) {
  return typeof value === "string" &&
    value.startsWith("/") &&
    !value.startsWith("//") &&
    !value.includes("\\")
    ? value
    : "/app/dashboard";
}
