/** Coordinate account access and supplier form steps. submit.ts owns the storage and listing writes. */
"use client";
import { issue, explain } from "@/lib/diagnostics";
import { useState, useRef, useEffect } from "react";
import { Link } from "@/i18n/navigation";
import ReviewSummary, { summarize, type ReviewGroup } from "./ReviewSummary";
import ProgressBar from "./ProgressBar";
import { createClient } from "@/lib/supabase/client";
import { type Kind, supplierTypes, media, profile } from "@/lib/supplier";
import { DraftDefaults, useRegistrationDraft } from "./Draft";
import StepAccount from "./StepAccount";
import { submit } from "./submit";
type WizardStep = {
  label: string;
  media?: boolean;
  title: string;
  intro: string;
  content: React.ReactNode;
};
export default function SignupWizard({
  steps,
  kind,
}: {
  steps: WizardStep[];
  kind: Kind;
}) {
  const [owner, setOwner] = useState<string | null>(null);
  const [email, setEmail] = useState("");
  const configured = !!(
    process.env.NEXT_PUBLIC_SUPABASE_URL &&
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY
  );
  useEffect(() => {
    if (!configured) return;
    const { data } = createClient().auth.onAuthStateChange((_, session) => {
      setOwner(session?.user.id ?? "");
      setEmail(session?.user.email ?? "");
    });
    return () => data.subscription.unsubscribe();
  }, [configured]);
  if (!configured) return <p>Registreringen er midlertidig utilgjengelig.</p>;
  if (owner === null) return <p>Åpner registreringen …</p>;
  if (!owner)
    return (
      <>
        <h1 className="mb-6 text-4xl">
          {kind === "rental"
            ? "Utleieprofil"
            : kind === "dj"
              ? "DJ-profil"
              : "Fotografprofil"}
        </h1>
        <StepAccount loginFirst />
      </>
    );
  return (
    <Registration
      key={owner + kind}
      owner={owner}
      email={email}
      steps={steps}
      kind={kind}
    />
  );
}
function Registration({
  owner,
  email,
  steps,
  kind,
}: {
  owner: string;
  email: string;
  steps: WizardStep[];
  kind: Kind;
}) {
  const working = useRegistrationDraft(owner, kind);
  async function save() {
    report("Lagrer utkast …");
    try {
      return await working.save();
    } finally {
      report("");
    }
  }
  const [progress, report] = useState("");
  const [problem, fail] = useState("");
  const [sent, finish] = useState(false);
  const [index, setIndex] = useState(0);
  const [preview, setPreview] = useState<ReviewGroup[]>([]);
  const heading = useRef<HTMLHeadingElement>(null);
  const last = index === steps.length - 1;
  function move(next: number) {
    fail("");
    setIndex(next);
    requestAnimationFrame(() => heading.current?.focus());
  }
  async function advance(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (progress || !working.draft) return;
    const form = event.currentTarget;
    fail("");
    if (last) {
      if (
        !form
          .querySelector<HTMLInputElement>("[name=consent]")
          ?.reportValidity()
      )
        return;
      if (!(await save())) return;
      report("Lagrer profil …");
      try {
        await submit(form, kind, owner, working.draft.submission_id, report);
        if (!(await working.remove()))
          fail("Profilen er sendt, men utkastet kunne ikke fjernes.");
        finish(true);
      } catch (err) {
        fail(explain(err, "SUP-001"));
      } finally {
        report("");
      }
      return;
    }
    const fields = form.querySelectorAll<
      HTMLInputElement | HTMLSelectElement | HTMLTextAreaElement
    >(
      '[data-active="true"] input, [data-active="true"] select, [data-active="true"] textarea',
    );
    const min = form.querySelector<HTMLInputElement>("[name=priceMin]");
    const max = form.querySelector<HTMLInputElement>("[name=priceMax]");
    if (max && min)
      max.setCustomValidity(
        max.valueAsNumber < min.valueAsNumber
          ? "Maksprisen må være minst like høy som minsteprisen."
          : "",
      );
    for (const field of fields) {
      if (field.name === "name")
        field.setCustomValidity(field.value.trim() ? "" : "Skriv inn et navn.");
      if (!field.validity.valid) {
        const details = field.closest("details");
        if (details) details.open = true;
        field.reportValidity();
        return;
      }
    }
    try {
      if (form.querySelector('[data-active="true"] input[type=file]'))
        media(form, kind);
      if (kind === "photographer" ? index === 1 : index === 0)
        profile(form, kind);
    } catch (err) {
      fail(explain(err, "SUP-001"));
      return;
    }
    if (index === steps.length - 2) {
      setPreview(
        summarize(
          form,
          steps.map((step) => step.title),
        ),
      );
    }
    if (await save()) move(index + 1);
  }
  if (working.failed)
    return (
      <p role="alert">
        Kunne ikke hente utkastet.{" "}
        <button className="underline" onClick={() => location.reload()}>
          Prøv igjen
        </button>
      </p>
    );
  if (!working.draft) return <p role="status">Henter utkast …</p>;
  return (
    <>
      <div className="mb-6 flex flex-wrap items-center justify-between gap-3 text-sm">
        <Link
          className="font-semibold underline underline-offset-4"
          href="/leverandor/min-bedrift"
        >
          ← Min bedrift
        </Link>
        <span className="break-all">{email}</span>
        <button
          disabled={!!progress}
          className="underline"
          onClick={async () => {
            try {
              const { error } = await createClient().auth.signOut({
                scope: "local",
              });
              if (error) throw error;
            } catch {
              fail(issue("AUTH-004"));
            }
          }}
        >
          Logg ut
        </button>
      </div>
      {sent && problem && <p role="alert">{problem}</p>}
      {sent ? (
        <section className="rounded-2xl bg-white p-7 shadow-sm" role="status">
          <h1 className="text-3xl">Profilen er sendt til godkjenning</h1>
          <p className="my-4">
            Vi har mottatt opplysningene dine. Profilen er ikke offentlig ennå.
          </p>
          <Link href="/leverandor/min-bedrift" className="underline">
            Følg status i Min bedrift →
          </Link>
        </section>
      ) : (
        <form
          ref={working.form}
          onChange={working.dirty}
          onClick={(e) => {
            if (
              e.target instanceof Element &&
              e.target.closest("button[aria-pressed]")
            )
              working.dirty();
          }}
          key={owner}
          onSubmit={advance}
          noValidate
          className="space-y-4"
        >
          <div>
            <p className="text-sm font-medium text-gold-700">
              {supplierTypes[kind].label} · Steg {index + 1} av {steps.length}
            </p>
            <h1 ref={heading} tabIndex={-1} className="mt-2 text-3xl">
              {steps[index].title}
            </h1>
            <p className="mt-2 text-stone-600">{steps[index].intro}</p>
          </div>
          <ProgressBar
            current={index}
            back={move}
            disabled={!!progress}
            labels={steps.map((step) => step.label)}
          />
          <div className="rounded-2xl bg-white p-6 shadow-sm">
            <fieldset inert={!!progress} className="min-w-0">
              <DraftDefaults fields={working.draft.fields}>
                {steps.map((step, i) => (
                  <div
                    key={step.title}
                    hidden={index !== i}
                    data-active={index === i}
                    className="space-y-4"
                  >
                    {step.content}
                  </div>
                ))}
              </DraftDefaults>
            </fieldset>
            {steps[index].media && (
              <p className="mt-4 text-sm">
                Maks 50 MB per fil. JPG, PNG, WebP, AVIF, MP4, MOV eller WebM.
              </p>
            )}
            {last && (
              <ReviewSummary
                groups={preview}
                email={email}
                edit={move}
                disabled={!!progress}
              />
            )}
          </div>
          {last && (
            <label className="flex items-start gap-3 text-sm">
              <input type="checkbox" name="consent" required className="mt-1" />
              Jeg har rett til å dele filene og godtar at profilen og
              kontaktadressen vises offentlig etter godkjenning.
            </label>
          )}
          {problem && (
            <p role="alert" className="text-red-800">
              {problem}
            </p>
          )}
          <aside className="text-sm space-y-2">
            <button
              type="button"
              className="underline"
              disabled={!!progress}
              onClick={() => void save()}
            >
              Lagre utkast
            </button>
            <button
              type="button"
              disabled={!!progress}
              className="ml-4 underline"
              onClick={async () => {
                if (await save()) location.assign("/leverandor/min-bedrift");
              }}
            >
              Lagre og avslutt
            </button>
            <p className="text-stone-600">
              Vi lagrer når du går videre. Velg filer og gi samtykke på nytt
              hvis du avslutter.
            </p>
            <p role="status">{progress || working.message}</p>
          </aside>
          <div className="flex flex-wrap justify-between gap-3 rounded-xl border border-stone-200 bg-white p-2 shadow-sm sm:sticky sm:bottom-2 sm:z-10">
            <button
              type="button"
              hidden={!index}
              disabled={!index || !!progress}
              onClick={() => move(index - 1)}
              className="rounded-lg border border-stone-300 bg-white px-5 py-3 disabled:opacity-40"
            >
              Tilbake
            </button>
            <button
              disabled={!!progress}
              type="submit"
              className="ml-auto rounded-lg bg-navy-900 px-5 py-3 text-white disabled:opacity-50"
            >
              {last
                ? "Send til godkjenning"
                : index === steps.length - 2
                  ? "Se over profilen"
                  : "Neste · " + steps[index + 1].label}
            </button>
          </div>
        </form>
      )}
    </>
  );
}
