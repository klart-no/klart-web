"use client";
import { useActionState, useState } from "react";
import { choices, type Decision } from "./moderation";

const explanation: Record<Decision, string> = {
  reject:
    "Søknaden fjernes fra listen. Leverandøren beholder profilen og ser begrunnelsen i Min bedrift.",
  changes:
    "Profilen blir et privat utkast. Leverandøren kan redigere og sende den inn på nytt.",
  suspend:
    "Profilen skjules. Leverandøren beholder opplysningene i Min bedrift.",
  edit: "Din egen profil flyttes til utkast i Min bedrift. Den blir ikke synlig før en ny godkjenning.",
  approve: "Profilen blir synlig i leverandørsøket.",
};

export default function DecisionForm({
  own,
  pending,
  submit,
}: {
  own: boolean;
  pending: boolean;
  submit: (state: string, data: FormData) => Promise<string>;
}) {
  const [decision, choose] = useState<Decision>();
  const options: Decision[] = own
    ? ["edit"]
    : pending
      ? ["approve", "changes", "reject"]
      : ["changes", "suspend"];
  if (!decision)
    return (
      <div className="flex flex-wrap gap-3">
        {options.map((d) => (
          <button
            key={d}
            type="button"
            className={d === "approve" ? "primary" : "secondary"}
            onClick={() => choose(d)}
          >
            {choices[d]}
          </button>
        ))}
      </div>
    );
  return (
    <Confirmation
      decision={decision}
      submit={submit}
      cancel={() => choose(undefined)}
    />
  );
}
function Confirmation({
  decision,
  submit,
  cancel,
}: {
  decision: Decision;
  submit: (state: string, data: FormData) => Promise<string>;
  cancel: () => void;
}) {
  const [message, action, saving] = useActionState(submit, "");
  const [note, setNote] = useState("");
  const [missing, showMissing] = useState(false);
  const required = decision !== "approve" && decision !== "edit";
  return (
    <form
      action={action}
      className="space-y-3 rounded-2xl bg-stone-50 p-4"
      onSubmit={(event) => {
        if (required && !note.trim()) {
          event.preventDefault();
          showMissing(true);
          event.currentTarget.querySelector("textarea")?.focus();
        }
      }}
    >
      <input type="hidden" name="decision" value={decision} />
      <h3 className="text-xl">{choices[decision]}</h3>
      <p className="text-sm">{explanation[decision]}</p>
      {decision !== "edit" && (
        <label>
          Privat tilbakemelding til leverandøren{" "}
          {required ? "(påkrevd)" : "(valgfritt)"}
          <textarea
            name="note"
            rows={3}
            maxLength={1000}
            aria-required={required}
            aria-invalid={missing}
            value={note}
            onChange={(e) => {
              setNote(e.target.value);
              showMissing(false);
            }}
            readOnly={saving}
          />
        </label>
      )}
      {(missing || message) && (
        <p className="text-red-800" role="alert">
          {missing ? "Skriv en kort begrunnelse før du bekrefter." : message}
        </p>
      )}
      <div className="flex flex-wrap gap-3">
        <button className="primary" disabled={saving}>
          {saving
            ? "Lagrer …"
            : decision === "reject"
              ? "Bekreft avslag"
              : decision === "approve"
                ? "Bekreft publisering"
                : decision === "edit"
                  ? "Bekreft tilbaketrekking"
                  : decision === "suspend"
                    ? "Bekreft stans"
                    : "Send tilbakemelding"}
        </button>
        <button
          type="button"
          className="secondary"
          disabled={saving}
          onClick={cancel}
        >
          Avbryt
        </button>
      </div>
    </form>
  );
}
