import { describe, expect, it } from "vitest";
import { mediaLibraries, validMediaLocation } from "@/lib/presenterhq/rules";
const org = "organization-a", workspace = "workspace-a";
describe("workspace media application rules", () => {
  it("accepts an upload only under its declared workspace prefix", () => {
    expect(validMediaLocation({ organization_id: org, workspace_id: workspace, storage_path: `${org}/w/${workspace}/id/file.png` })).toBe(true);
    expect(validMediaLocation({ organization_id: org, workspace_id: workspace, storage_path: `${org}/w/workspace-b/id/file.png` })).toBe(false);
    expect(validMediaLocation({ organization_id: org, workspace_id: workspace, storage_path: `${org}/id/file.png` })).toBe(false);
    expect(validMediaLocation({ organization_id: org, workspace_id: workspace, storage_path: `organization-b/w/${workspace}/id/file.png` })).toBe(false);
  });
  it("does not accept workspace paths as organization-library uploads", () => {
    expect(validMediaLocation({ organization_id: org, storage_path: `${org}/id/file.png` })).toBe(true);
    expect(validMediaLocation({ organization_id: org, workspace_id: null, storage_path: `${org}/id/file.png` })).toBe(true);
    expect(validMediaLocation({ organization_id: org, workspace_id: null, storage_path: `${org}/w/${workspace}/id/file.png` })).toBe(false);
    expect(validMediaLocation({ organization_id: org, storage_path: `organization-b/id/file.png` })).toBe(false);
  });
  const workspaces = [{ id: workspace, organization_id: org, name: "Editable" }, { id: "workspace-b", organization_id: org, name: "Read only" }, { id: "workspace-c", organization_id: "organization-b", name: "Other organization" }];
  it.each(["owner", "admin", "creator"])("defaults %s to the organization library", role => {
    expect(mediaLibraries(org, "user", [{ organization_id: org, user_id: "user", role }], workspaces, [workspace])[0]).toEqual({ id: "organization", name: "Organization library" });
  });
  it("offers a workspace editor only their current-organization editable workspaces", () => {
    expect(mediaLibraries(org, "user", [{ organization_id: org, user_id: "user", role: "viewer" }, { organization_id: org, user_id: "someone-else", role: "owner" }], workspaces, [workspace, "workspace-c"])).toEqual([{ id: workspace, name: "Editable" }]);
  });
  it("offers no upload library to a viewer without an editable workspace", () => {
    expect(mediaLibraries(org, "user", [{ organization_id: org, user_id: "user", role: "viewer" }], workspaces, [])).toEqual([]);
  });
});
