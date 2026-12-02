import { createContext, useContext } from "react";
import type { getFoundation } from "@/lib/presenterhq/foundation.functions";
export type Foundation = Awaited<ReturnType<typeof getFoundation>>;
export type AppState = {
  data: Foundation;
  organizationId: string;
  setOrganizationId: (id: string) => void;
  refresh: () => Promise<void>;
};
export const FoundationContext = createContext<AppState | null>(null);
export function useFoundation() {
  const value = useContext(FoundationContext);
  if (!value) throw new Error("Organization context unavailable.");
  return value;
}
