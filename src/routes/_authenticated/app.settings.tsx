import { useState } from "react";
import { createFileRoute } from "@tanstack/react-router";
import { useServerFn } from "@tanstack/react-start";
import { toast } from "sonner";
import { Save } from "lucide-react";
import { useFoundation } from "@/components/app/foundation-context";
import { saveSettings, saveProfile } from "@/lib/presenterhq/foundation.functions";
import { pageHead } from "@/lib/presenterhq/seo";
import { canManage } from "@/lib/presenterhq/rules";
import { Button } from "@/components/ui/button";
export const Route = createFileRoute("/_authenticated/app/settings")({
  head: () =>
    pageHead(
      "Settings",
      "Manage your PresenterHQ organization branding and account profile.",
      "/app/settings",
      true,
    ),
  component: Settings,
});
function Settings() {
  const { data, organizationId, refresh } = useFoundation();
  const org = data.organizations.find((o) => o.id === organizationId);
  if (!org) return null;
  const branding = org.branding;
  const brandName =
    branding &&
    typeof branding === "object" &&
    !Array.isArray(branding) &&
    typeof branding["brand_name"] === "string"
      ? branding["brand_name"]
      : "";
  return (
    <SettingsForm
      key={organizationId}
      orgName={org.name}
      brandName={brandName}
      fullName={data.profile?.full_name ?? ""}
    />
  );
}
function SettingsForm({
  orgName,
  brandName,
  fullName,
}: {
  orgName: string;
  brandName: string;
  fullName: string;
}) {
  const { data, organizationId, refresh } = useFoundation();
  const managed = canManage(
    data.roles.find((r) => r.organization_id === organizationId && r.user_id === data.userId)?.role,
  );
  const [name, setName] = useState(orgName),
    [brand, setBrand] = useState(brandName),
    [full, setFull] = useState(fullName),
    [busy, setBusy] = useState(false);
  const save = useServerFn(saveSettings),
    profileSave = useServerFn(saveProfile);
  return (
    <>
      <div className="app-title">
        <h1>Settings</h1>
      </div>
      <form
        className="max-w-lg"
        onSubmit={async (e) => {
          e.preventDefault();
          setBusy(true);
          try {
            if (managed)
              await save({
                data: { organization_id: organizationId, name, brand_name: brand, full_name: full },
              });
            else await profileSave({ data: full });
            await refresh();
            toast.success("Settings saved.");
          } catch (e) {
            toast.error(e instanceof Error ? e.message : "Unable to save.");
          } finally {
            setBusy(false);
          }
        }}
      >
        <h2 className="font-semibold">Organization branding</h2>
        <label className="field">
          Organization name
          <input
            disabled={!managed}
            value={name}
            maxLength={120}
            required
            onChange={(e) => setName(e.target.value)}
          />
        </label>
        <label className="field">
          Presentation brand name
          <input
            disabled={!managed}
            value={brand}
            maxLength={120}
            onChange={(e) => setBrand(e.target.value)}
          />
        </label>
        <h2 className="font-semibold mt-9">Your profile</h2>
        <label className="field">
          Full name
          <input value={full} maxLength={120} onChange={(e) => setFull(e.target.value)} />
        </label>
        <Button className="mt-6" type="submit" disabled={busy}>
          <Save />
          {busy ? "Saving…" : "Save settings"}
        </Button>
      </form>
    </>
  );
}
