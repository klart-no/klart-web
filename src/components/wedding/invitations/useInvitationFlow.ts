/** Keep drafts, delivery quota and preview state in one mounted hook across invitation steps. */
import {
  batchLimit,
  canInvite,
  destinationOwners,
  recipient,
  validateContacts,
  type Channel,
  type Contact,
} from "@/lib/invitations";
import { createClient } from "@/lib/supabase/client";
import { today, type Guest, type Wedding } from "@/lib/wedding";
import { useEffect, useState } from "react";
import { blank } from "../ContactGrid";
export type InvitationProps = {
  designFirst: boolean;
  save: (w: Wedding) => Promise<boolean>;
  datePrompt: React.ReactNode;
  follow?: boolean;
  actor: string;
  w: Wedding;
  guests: Guest[];
  demo: boolean;
  busy: boolean;
  add: (rows: Guest[]) => Promise<boolean>;
};
type Result = { id: string; state: "accepted" | "unknown" | "failed" };
export function useInvitationFlow({
  actor,
  w,
  guests,
  demo,
  designFirst,
  follow = false,
}: InvitationProps) {
  const key = "no-contacts-" + actor + "-" + (w.owner_id || "demo");
  const [restored] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(key) || "null");
    } catch {
      return null;
    }
  });
  const [groupName, setGroupName] = useState<string>(restored?.groupName || "");
  const [group, setGroup] = useState("");
  const [custom, setMessage] = useState<string>(restored?.custom || "");
  const [input, setContacts] = useState<Contact[]>(
      () => restored?.input || Array.from({ length: 3 }, blank),
    ),
    [reading, setReading] = useState(false),
    [channel, setChannel] = useState<Channel>("sms"),
    [reminder, setReminder] = useState(follow);
  const [enabled, setEnabled] = useState({ sms: false, email: false }),
    [selected, setSelected] = useState<string[]>([]),
    [preview, setPreviewVersion] = useState(""),
    [notice, setNotice] = useState("");
  const [working, setWorking] = useState(false),
    [results, setResults] = useState<Result[]>([]);
  const dirty = input.some((row) => row.some(Boolean));
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    try {
      if (dirty || custom || groupName)
        sessionStorage.setItem(
          key,
          JSON.stringify({ input, custom, groupName }),
        );
      else sessionStorage.removeItem(key);
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [input, custom, groupName, dirty, key]);
  const groups = [
    ...new Set(guests.map((g) => g.circle).filter(Boolean)),
  ].sort();
  type Log = {
    id: string;
    channel: Channel;
    state: Result["state"] | "reserved";
    at: string;
    reminder: boolean;
    current: boolean;
  };
  const [summary, setSummary] = useState<{
    used: number;
    history: Log[];
  } | null>(null);
  useEffect(() => {
    if (demo || !w.owner_id) return;
    let active = true;
    const db = createClient();
    const sync = async () => {
      try {
        const { data, error } = await db.rpc("no_delivery_summary", {
          wid: w.owner_id,
        });
        if (active) setSummary(error ? null : data);
      } catch {
        if (active) setSummary(null);
      }
    };
    void sync();
    const timer = setInterval(() => {
      if (document.visibilityState === "visible") void sync();
    }, 60000);
    return () => {
      active = false;
      clearInterval(timer);
    };
  }, [demo, w.owner_id, working]);
  const [panel, setStep] = useState<
    "design" | "add" | "select" | "preview" | "send" | "follow"
  >(designFirst ? "design" : follow ? "follow" : "select");
  const waiting = guests.filter((g) => g.sent_at && g.attending === null);
  const [sample, setSample] = useState("");

  useEffect(() => {
    if (!demo)
      fetch("/api/utsending", { cache: "no-store" })
        .then((r) => (r.ok ? r.json() : null))
        .then((v) => {
          if (v) setEnabled(v);
        })
        .catch(() => {});
  }, [demo]);
  // Bind the preview to recipient revisions and provider mode. Any change requires a fresh review.
  const live = !demo && enabled[channel];
  const { rows, errors } = validateContacts(input, guests);
  const blocked = new Set(
    summary?.history
      .filter(
        (h) => h.current && h.reminder === reminder && h.state !== "failed",
      )
      .map((h) => h.id),
  );
  const eligible = guests.filter(
    (g) =>
      canInvite(g, reminder) &&
      !blocked.has(g.id) &&
      (!group || g.circle === group),
  );
  const remaining = Math.max(0, batchLimit - (summary?.used || 0));
  const capacity = live ? remaining : batchLimit;
  const owners = destinationOwners(guests, channel);
  const allowed = (g: Guest) => owners.get(recipient(g, channel))?.length === 1;
  const ready = eligible.filter(allowed);
  const chosen = ready.filter((g) => selected.includes(g.id));
  const example = chosen.find((g) => g.id === sample) || chosen[0];
  const version = JSON.stringify([
    w.revision,
    custom,
    channel,
    reminder,
    live,
    chosen.map((g) => [g.id, g.revision]),
  ]);
  const expired = today() > (w.deadline || w.event_date);
  function reset() {
    setSelected([]);
    setPreviewVersion("");
    setNotice("");
    setResults([]);
  }
  function link(g: Guest) {
    return (
      (live ? "https://www.nordicoccasions.no" : location.origin) +
      "/invitasjon#" +
      (demo ? "demo-" : "") +
      g.token
    );
  }
  async function send() {
    if (
      !chosen.length ||
      chosen.length > batchLimit ||
      version !== preview ||
      working
    )
      return;
    if (!live) {
      setNotice(
        "Test fullført · " +
          chosen.length +
          " personlige meldinger. Ingen meldinger ble sendt. Åpne en invitasjon nedenfor for å prøve svarskjemaet.",
      );
      return;
    }
    if (
      expired ||
      !confirm(
        "Send " +
          chosen.length +
          " separate " +
          (channel === "sms" ? "SMS-er" : "e-poster") +
          " nå? Dette kan koste penger. Sjekk at mottakerne ønsker invitasjonen og har tilgang til nettstedet.",
      )
    )
      return;
    setWorking(true);
    setNotice("");
    setResults([]);
    try {
      const res = await fetch("/api/utsending", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          confirm: true,
          template: custom,
          channel,
          reminder,
          owner: w.owner_id,
          revision: w.revision,
          targets: chosen.map((g) => ({ id: g.id, revision: g.revision })),
        }),
      });
      if (!res.ok) {
        setNotice(
          res.status === 422
            ? "Delt kontakt i gjestelisten. Oppdater listen og kontroller alle grupper."
            : res.status === 429
              ? "Utvalget overstiger grensen på 300 forsøk siste 24 timer. Velg færre eller prøv senere."
              : res.status === 409
                ? "Utsending stoppet. Sjekk tidligere utsendinger, svarfrist og dagsgrense, og oppdater listen."
                : "Kunne ikke bekrefte utsendingen. Kontroller status før du prøver igjen.",
        );
        return;
      }
      const { results }: { results: Result[] } = await res.json();
      setResults(results);
      setNotice(
        results.filter((r) => r.state === "accepted").length +
          " av " +
          results.length +
          " godtatt for sending. Levering er ikke bekreftet.",
      );
      setStep("follow");
      setSelected([]);
      document.dispatchEvent(new Event("visibilitychange"));
    } catch {
      setNotice(
        "Uavklart utsending. Sjekk hos leverandøren før du gjør noe mer.",
      );
    } finally {
      setWorking(false);
    }
  }
  return {
    allowed,
    capacity,
    channel,
    setChannel,
    chosen,
    custom,
    dirty,
    eligible,
    errors,
    example,
    expired,
    setGroup,
    group,
    groupName,
    groups,
    input,
    link,
    live,
    setReminder,
    notice,
    setStep,
    panel,
    setContacts,
    setSample,
    preview,
    reading,
    ready,
    setResults,
    remaining,
    reminder,
    setGroupName,
    reset,
    results,
    rows,
    setSelected,
    selected,
    send,
    setReading,
    setPreviewVersion,
    storageError,
    summary,
    setNotice,
    version,
    waiting,
    working,
    setMessage,
  };
}
export type InvitationFlow = ReturnType<typeof useInvitationFlow>;
