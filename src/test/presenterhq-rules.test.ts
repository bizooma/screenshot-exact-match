import { describe, it, expect } from "vitest";
import {
  validateMedia,
  MAX_MEDIA_BYTES,
  invitationStatus,
  canManage,
  safeNext,
} from "@/lib/presenterhq/rules";
describe("PresenterHQ access and file rules", () => {
  it("only owner and admin roles manage organizations", () => {
    expect(canManage("owner")).toBe(true);
    expect(canManage("admin")).toBe(true);
    expect(canManage("creator")).toBe(false);
    expect(canManage("viewer")).toBe(false);
    expect(canManage(undefined)).toBe(false);
  });
  it("accepts supported narration without executable content", () => {
    expect(validateMedia("audio/mpeg", 1024)).toBeNull();
    expect(validateMedia("text/html", 1024)).toBe("This file type is not supported.");
  });
  it("enforces the 50 MB upload limit and rejects empty files", () => {
    expect(MAX_MEDIA_BYTES).toBe(52428800);
    expect(validateMedia("application/pdf", 52428800)).toBeNull();
    expect(validateMedia("application/pdf", 52428801)).not.toBeNull();
    expect(validateMedia("application/pdf", 0)).not.toBeNull();
  });
  it("expires invitations at the exact expiry time", () => {
    const invitation = { expires_at: "2026-12-09T12:00:00Z", revoked_at: null, accepted_at: null };
    expect(invitationStatus(invitation, Date.parse("2026-12-09T11:59:59Z"))).toBe("Pending");
    expect(invitationStatus(invitation, Date.parse("2026-12-09T12:00:00Z"))).toBe("Expired");
  });
  it("revoked invitations remain unavailable", () => {
    expect(
      invitationStatus(
        {
          expires_at: "2027-01-01T00:00:00Z",
          revoked_at: "2026-12-02T12:00:00Z",
          accepted_at: null,
        },
        Date.parse("2026-12-02T13:00:00Z"),
      ),
    ).toBe("Revoked");
  });
  it("rejects external post-login destinations", () => {
    expect(safeNext("https://attacker.test")).toBe("/app/dashboard");
    expect(safeNext("//attacker.test")).toBe("/app/dashboard");
    expect(safeNext("/\\attacker.test")).toBe("/app/dashboard");
    expect(safeNext("/invite?token=private")).toBe("/invite?token=private");
  });
});
