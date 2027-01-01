export type OrganizationRole = "owner" | "admin" | "creator" | "presenter" | "viewer" | "member";
const organizationRoleLabels: Record<OrganizationRole, string> = {
  owner: "Owner",
  admin: "Admin",
  creator: "Creator",
  presenter: "Presenter",
  viewer: "Viewer",
  member: "Workspace access only",
};
export function organizationRoleLabel(role: string) {
  return Object.hasOwn(organizationRoleLabels, role)
    ? organizationRoleLabels[role as OrganizationRole]
    : role;
}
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
export function validMediaLocation(data: { organization_id: string; workspace_id?: string | null | undefined; storage_path: string }) {
  if (data.workspace_id)
    return data.storage_path.startsWith(`${data.organization_id}/w/${data.workspace_id}/`);
  return data.storage_path.startsWith(`${data.organization_id}/`) && data.storage_path.split("/")[1] !== "w";
}
export function mediaLibraries(
  organizationId: string,
  userId: string,
  roles: { organization_id: string; user_id: string; role: string }[],
  workspaces: { organization_id: string; id: string; name: string }[],
  editableWorkspaceIds: string[],
) {
  const organizationLibrary = roles.some(r => r.organization_id === organizationId && r.user_id === userId && ["owner", "admin", "creator"].includes(r.role));
  return [
    ...(organizationLibrary ? [{ id: "organization", name: "Organization library" }] : []),
    ...workspaces.filter(w => w.organization_id === organizationId && editableWorkspaceIds.includes(w.id)).map(w => ({ id: w.id, name: w.name })),
  ];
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
