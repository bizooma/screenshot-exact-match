import { queryOptions } from "@tanstack/react-query";
import { getFoundation } from "./foundation.functions";
export const foundationQuery = queryOptions({
  queryKey: ["foundation"],
  queryFn: () => getFoundation(),
  staleTime: 15000,
});
