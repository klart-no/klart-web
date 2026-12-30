/** Create or resume the supplier draft, upload its media, then submit the matching version for review. */
import { DisplayError, issue, responseIssue } from "@/lib/diagnostics";
import { createClient } from "@/lib/supabase/client";
import {
  media,
  minPortfolio,
  supplierTypes,
  profile,
  bucket,
  types,
  type Kind,
} from "@/lib/supplier";

/** Plain-language text for each way the database can refuse an incomplete profile. */
function incomplete(message: string, kind: Kind) {
  if (message.endsWith("consent"))
    return "Du må godta vilkårene før profilen kan sendes inn. Kryss av for samtykke og prøv igjen.";
  if (message.endsWith("media count"))
    return kind === "photographer"
      ? `Antall filer stemmer ikke. Du trenger minst ${minPortfolio} og høyst 150 porteføljebilder. Du kan i tillegg velge ett profilbilde og opptil 6 videoer.`
      : "Antall filer stemmer ikke. Du kan velge ett profilbilde, opptil 10 bilder og opptil 3 videoer.";
  return "Noen av filene ble ikke lagret riktig. Prøv å sende inn på nytt. Hvis det feiler igjen, velg filene på nytt.";
}

export async function submit(
  form: HTMLFormElement,
  kind: Kind,
  owner: string,
  id: string,
  progress: (s: string) => void,
  retained: { group: string; path: string }[] = [],
  version?: string,
) {
  const row = profile(form, kind),
    files = media(
      form,
      kind,
      retained.map((f) => f.group),
    );
  const db = createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user?.email || user.id !== owner)
    throw new DisplayError("Logg inn med samme konto før du fortsetter.");
  const storage = db.storage.from(bucket);
  const find = () =>
    db
      .from("listings")
      .select("status")
      .eq("owner_user_id", owner)
      .eq("id", id)
      .maybeSingle();
  const previous = await find();
  if (previous.error)
    throw new DisplayError(
      issue(
        "SUP-001",
        "database",
        "Kunne ikke hente profilstatus. Prøv igjen.",
      ),
    );
  if (version && !previous.data)
    throw new DisplayError("Profilen finnes ikke lenger.");
  if (!version && previous.data?.status === "pending") return;
  if (previous.data && previous.data.status !== "draft")
    throw new DisplayError("Profilen er allerede behandlet.");
  if (files.length) {
    const response = await fetch("/api/leverandor", { method: "POST" }).catch(
      () => null,
    );
    if (!response) throw new DisplayError(issue("SUP-002", "network"));
    if (!response.ok)
      throw new DisplayError(
        responseIssue(
          response,
          "SUP-002",
          "Kunne ikke åpne mediebiblioteket. Sjekk innloggingen og prøv igjen.",
        ),
      );
  }
  const base = { ...row, contact_email: user.email };
  const draft = version
    ? null
    : previous.data
      ? db.from("listings").update(base).eq("id", id).eq("status", "draft")
      : db.from("listings").insert({
          ...base,
          id,
          owner_user_id: owner,
          status: "draft",
          slug: supplierTypes[kind].slug + "-" + id,
        });
  if (draft && (await draft.select("id").single()).error)
    throw new DisplayError(
      issue(
        "SUP-001",
        "database",
        "Kunne ikke lagre profilen. Sjekk opplysningene og prøv igjen.",
      ),
    );
  const uploaded: string[] = [];
  const entries = files.map(({ file, group }) => ({
    group,
    path: owner + "/" + id + "/" + crypto.randomUUID() + "." + types[file.type],
  }));
  try {
    for (let i = 0; i < files.length; i += 4) {
      progress("Laster opp filer · " + i + " av " + files.length);
      const results = await Promise.allSettled(
        files.slice(i, i + 4).map(async ({ file }, j) => {
          const path = entries[i + j].path;
          const { error } = await storage.upload(path, file, {
            contentType: file.type,
          });
          if (error) throw error;
          uploaded.push(path);
        }),
      );
      if (results.some((r) => r.status === "rejected")) throw Error();
    }
  } catch {
    if (uploaded.length) await storage.remove(uploaded);
    throw new DisplayError(
      issue(
        "SUP-002",
        "storage",
        "Opplastingen ble avbrutt. Du kan prøve igjen med de samme filene.",
      ),
    );
  }
  progress("Sender til godkjenning …");
  const update = db
    .from("listings")
    .update({
      ...base,
      details: {
        ...row.details,
        media: [...retained, ...entries],
        consent_at: new Date().toISOString(),
      },
      status: "pending",
    })
    .eq("id", id)
    .eq("status", "draft");
  if (version) update.eq("updated_at", version);
  const result = await update.select("id").single();
  if (result.error) {
    const check = await find();
    if (check.data?.status === "pending") return;
    if (check.data?.status === "draft" && uploaded.length)
      await storage.remove(uploaded);
    // The database refuses profiles that are not complete (see no_supplier_guard).
    const reason = result.error.message.startsWith("incomplete submission")
      ? incomplete(result.error.message, kind)
      : "";
    if (reason) throw new DisplayError(issue("SUP-001", "database", reason));
    throw new DisplayError(issue("SUP-001", "database"));
  }
}
