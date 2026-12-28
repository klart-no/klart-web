/** Page keys stay stable across translations. Numeric hashes are a public bookmark format. */
export const pageLabels = {
  overview: "Oversikt",
  guests: "Gjesteliste",
  budget: "Budsjett",
  checklist: "Sjekkliste",
  settings: "Innstillinger",
  design: "Utform invitasjon",
  seating: "Bordplan",
  album: "Fotoalbum",
  catering: "Mat og allergier",
  program: "Program for gjestene",
  suppliers: "Mine leverandører",
  runSheet: "Privat kjøreplan",
  invitations: "Send og følg opp",
  offers: "Mine tilbud",
  findSupplier: "Finn leverandør",
} as const;
export type PlannerPage = keyof typeof pageLabels;
const hashes: Record<PlannerPage, string> = {
  overview: "#plan-0",
  guests: "#plan-1",
  budget: "#plan-2",
  checklist: "#plan-3",
  settings: "#plan-4",
  design: "#plan-5",
  seating: "#plan-6",
  album: "#plan-7",
  catering: "#plan-8",
  program: "#plan-9",
  suppliers: "#plan-10",
  runSheet: "#plan-11",
  invitations: "#plan-12",
  offers: "#plan-13",
  findSupplier: "#plan-14",
};
export function pageHash(page: PlannerPage) {
  return hashes[page];
}
export function pageFromHash(hash: string): PlannerPage {
  return (
    (Object.keys(hashes) as PlannerPage[]).find(
      (page) => hashes[page] === hash,
    ) ?? "overview"
  );
}
