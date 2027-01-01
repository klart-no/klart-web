import type { Listing } from "./model.ts";

export const queueStatuses = ["pending", "published"] as const;
export function reviewGroups(rows: Listing[]) {
  return queueStatuses.map((status) => ({
    status,
    title:
      status === "pending" ? "Venter på godkjenning" : "Godkjent og publisert",
    profiles: rows.filter((r) => r.status === status),
  }));
}

export const choices = {
  approve: "Godkjenn og publiser",
  changes: "Be om endringer",
  reject: "Avslå",
  suspend: "Stans publisering",
  edit: "Trekk tilbake",
};
export type Decision = keyof typeof choices;
export function reviewNote(decision: Decision, input: string) {
  if (decision === "edit") return "";
  const note = input.trim();
  if (note.length > 1000 || (!note && decision !== "approve")) return null;
  return note;
}
