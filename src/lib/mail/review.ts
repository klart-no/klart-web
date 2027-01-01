import { supplierTypes, type Kind } from "../supplier.ts";

export type Submission = {
  id: string;
  updated_at: string;
  name: string;
  kind: Kind;
  region: string;
};

export function reviewAlert(row: Submission) {
  const field = (s: string) => s.replace(/\s+/g, " ").trim().slice(0, 120);
  return {
    recipient: "admin@mail.nordicoccasions.no",
    key: `profile-review/${row.id}/${row.updated_at}`,
    notice: {
      subject: "Leverandørprofil venter på godkjenning",
      body: [field(row.name), supplierTypes[row.kind].label, field(row.region)]
        .filter(Boolean)
        .join(" · "),
      label: "Gå til leverandørkontroll",
      path: "/admin",
      footer:
        "Du får dette varselet når en leverandør sender inn en profil til vurdering.",
    },
  };
}
