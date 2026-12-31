"use client";
import {
  createContext,
  useContext,
  useEffect,
  useRef,
  useState,
  type ReactNode,
} from "react";
import { createClient } from "@/lib/supabase/client";
import { supplierStart } from "@/lib/supplierStart";
import { detailKeys, type Kind } from "@/lib/supplier";

const table = "no_supplier_registration_drafts";
const allowed = new Set<string>([
  "name",
  "region",
  "priceMin",
  "priceMax",
  "about",
  "included",
  ...detailKeys,
]);
type Fields = Record<string, string[]>;
type Draft = { fields: Fields; submission_id: string; revision: string | null };
const Defaults = createContext<Fields>({});
export const useDraftDefaults = () => useContext(Defaults);

function controls(form: HTMLFormElement) {
  return Array.from(
    form.querySelectorAll<
      HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement
    >("input[name],textarea[name],select[name]"),
  ).filter(
    (el) =>
      !["file", "password", "hidden"].includes(el.type) &&
      (allowed.has(el.name) ||
        /^package-[0-4]-(name|includes|price)$/.test(el.name)),
  );
}
function capture(form: HTMLFormElement) {
  const fields: Fields = {};
  for (const el of controls(form)) {
    if (el instanceof HTMLInputElement && el.type === "checkbox" && !el.checked)
      continue;
    (fields[el.name] ??= []).push(el.value);
  }
  fields.tags = Array.from(
    form.querySelectorAll("button[aria-pressed=true]"),
    (el) => el.textContent?.trim() ?? "",
  );
  return fields;
}
function restore(form: HTMLFormElement, fields: Fields) {
  for (const el of controls(form)) {
    const values = fields[el.name];
    if (!values) continue;
    if (el instanceof HTMLInputElement && el.type === "checkbox")
      el.checked = values.includes(el.value);
    else el.value = values[0] ?? "";
  }
}
export function useRegistrationDraft(owner: string, kind: Kind) {
  const [draft, setDraft] = useState<Draft | null>(null);
  const [failed, fail] = useState(false);
  const [message, show] = useState("");
  const form = useRef<HTMLFormElement>(null);
  const version = useRef<string | null>(null);
  const key = () => createClient().from(table);
  useEffect(() => {
    let current = true;
    async function load() {
      try {
        const { data, error } = await createClient()
          .from(table)
          .select("fields,revision,submission_id")
          .eq("owner_id", owner)
          .eq("kind", kind)
          .maybeSingle();
        if (!current) return;
        if (error) throw error;
        const fields: Fields = {};
        // Never merge signup defaults into an edited draft, even if a field was cleared.
        if (!data) {
          const {
            data: { user },
            error: authError,
          } = await createClient().auth.getUser();
          if (!current) return;
          if (authError || !user || user.id !== owner) throw Error();
          const start = supplierStart(user.user_metadata?.supplier_start);
          if (start?.kind === kind) {
            fields.name = [start.name];
            fields.region = [start.region];
          }
        }
        for (const [name, value] of Object.entries(data?.fields ?? {}))
          if (Array.isArray(value) && value.every((v) => typeof v === "string"))
            fields[name] = value;
        version.current = data?.revision ?? null;
        setDraft({
          fields,
          revision: version.current,
          submission_id: data?.submission_id ?? crypto.randomUUID(),
        });
        if (data)
          show(
            "Utkast hentet. Se gjennom stegene og velg eventuelle filer på nytt.",
          );
      } catch {
        if (current) fail(true);
      }
    }
    void load();
    return () => {
      current = false;
    };
  }, [owner, kind]);
  useEffect(() => {
    if (draft && form.current) restore(form.current, draft.fields);
  }, [draft]);
  // Compare revisions so an older browser cannot silently replace another device's work.
  async function save() {
    if (!draft || !form.current) return false;
    const fields = capture(form.current),
      revision = crypto.randomUUID();
    try {
      const write = version.current
        ? key()
            .update({ fields, revision })
            .eq("owner_id", owner)
            .eq("kind", kind)
            .eq("revision", version.current)
        : key().insert({
            fields,
            revision,
            owner_id: owner,
            kind,
            submission_id: draft.submission_id,
          });
      const { error } = await write.select("revision").single();
      if (error) throw error;
      version.current = revision;
      show("Utkast lagret på kontoen din.");
      return true;
    } catch {
      show(
        "Ikke lagret. Sjekk nettet. Hvis du har lagret på en annen enhet, last siden på nytt før du fortsetter.",
      );
      return false;
    }
  }
  async function remove() {
    if (!version.current) return true;
    try {
      const { error } = await key()
        .delete()
        .eq("owner_id", owner)
        .eq("kind", kind)
        .eq("revision", version.current)
        .select("revision")
        .single();
      return !error;
    } catch {
      return false;
    }
  }
  return {
    draft,
    failed,
    form,
    message,
    save,
    remove,
    dirty: () => show("Ulagrede endringer"),
  };
}

export function DraftDefaults({
  fields,
  children,
}: {
  fields: Fields;
  children: ReactNode;
}) {
  return <Defaults.Provider value={fields}>{children}</Defaults.Provider>;
}
