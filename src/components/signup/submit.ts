import { createClient } from "@/lib/supabase/client";
import { media, profile, bucket, types, type Kind } from "@/lib/supplier";

export async function submit(
  form: HTMLFormElement,
  kind: Kind,
  owner: string,
  id: string,
  progress: (s: string) => void,
) {
  const row = profile(form, kind),
    files = media(form, kind);
  const db = createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user?.email || user.id !== owner)
    throw Error("Logg inn med samme konto før du fortsetter.");
  const storage = db.storage.from(bucket);
  const find = () =>
    db
      .from("listings")
      .select("status")
      .eq("owner_user_id", owner)
      .eq("id", id)
      .maybeSingle();
  const previous = await find();
  if (previous.error) throw Error("Kunne ikke hente profilstatus. Prøv igjen.");
  if (previous.data?.status === "pending") return;
  if (previous.data && previous.data.status !== "draft")
    throw Error("Profilen er allerede behandlet.");
  if (files.length && !(await fetch("/api/leverandor", { method: "POST" })).ok)
    throw Error(
      "Kunne ikke åpne mediebiblioteket. Sjekk innloggingen og prøv igjen.",
    );
  const base = { ...row, contact_email: user.email };
  const draft = previous.data
    ? db.from("listings").update(base).eq("id", id).eq("status", "draft")
    : db.from("listings").insert({
        ...base,
        id,
        owner_user_id: owner,
        status: "draft",
        slug: (kind === "dj" ? "dj" : "fotograf") + "-" + id,
      });
  if ((await draft.select("id").single()).error)
    throw Error(
      "Kunne ikke lagre profilen. Sjekk opplysningene og prøv igjen.",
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
    throw Error(
      "Opplastingen ble avbrutt. Du kan prøve igjen med de samme filene.",
    );
  }
  progress("Sender til godkjenning …");
  const result = await db
    .from("listings")
    .update({
      details: {
        ...row.details,
        media: entries,
        consent_at: new Date().toISOString(),
      },
      status: "pending",
    })
    .eq("id", id)
    .eq("status", "draft")
    .select("id")
    .single();
  if (result.error) {
    const check = await find();
    if (check.data?.status === "pending") return;
    if (check.data?.status === "draft" && uploaded.length)
      await storage.remove(uploaded);
    throw Error("Kunne ikke bekrefte innsendingen. Prøv igjen.");
  }
}
