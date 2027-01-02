/** Keep drafts, delivery quota and preview state in one mounted hook across invitation steps. */
import { issue, responseIssue } from "@/lib/diagnostics";
import {
  isGuestLanguage,
  guestLanguageOf,
  type GuestLanguage,
} from "@/i18n/languages";
import {
  invitationPath,
  invitationText,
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
  initialGuest?: string;
  designFirst: boolean;
  openGuests: () => void;
  markSent: (guest: Guest, reminder: boolean) => Promise<boolean>;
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
  initialGuest,
  follow = false,
}: InvitationProps) {
  const key =
    "no-contacts-" +
    actor +
    "-" +
    (w.owner_id || "demo") +
    (initialGuest ? "-single" : follow ? "-follow" : "");
  const [restored] = useState(() => {
    try {
      return JSON.parse(sessionStorage.getItem(key) || "null");
    } catch {
      return null;
    }
  });
  const target = guests.find((g) => g.id === initialGuest);
  const [groupName, setGroupName] = useState<string>(restored?.groupName || "");
  const [group, setGroup] = useState("");
  // One message per language. Each guest gets the message in their own language.
  const [templates, setTemplates] = useState<Record<string, string>>(() => {
    if (target) return {};
    const saved = restored?.templates;
    if (saved && typeof saved === "object" && !Array.isArray(saved))
      return Object.fromEntries(
        Object.entries(saved).filter(([, v]) => typeof v === "string"),
      ) as Record<string, string>;
    // Drafts saved before guests had a language of their own.
    return {
      ...(typeof restored?.custom === "string" && restored.custom
        ? { nb: restored.custom }
        : {}),
      ...(typeof restored?.english === "string" && restored.english
        ? { en: restored.english }
        : {}),
    };
  });
  // An explicit choice applies to this draft only. Never change the guest records.
  const [batchLanguage, setBatchLanguage] = useState<GuestLanguage | undefined>(
    () =>
      !target && !follow && isGuestLanguage(restored?.batchLanguage)
        ? restored.batchLanguage
        : undefined,
  );
  const languageFor = (g: Guest) =>
    batchLanguage ?? guestLanguageOf(g.language);
  const [input, setContacts] = useState<Contact[]>(
      () => restored?.input || Array.from({ length: 3 }, blank),
    ),
    [reading, setReading] = useState(false),
    [channel, setChannel] = useState<Channel>("sms"),
    [reminder, setReminder] = useState(
      target ? !!target.sent_at : follow || Boolean(restored?.reminder),
    );
  const [channelError, setChannelError] = useState("");
  const [historyError, setHistoryError] = useState("");
  const [enabled, setEnabled] = useState({ sms: false, email: false }),
    [selected, setSelected] = useState<string[]>(() =>
      target
        ? [target.id]
        : follow
          ? []
          : Array.isArray(restored?.selected)
            ? restored.selected
            : [],
    ),
    [preview, setPreviewVersion] = useState(""),
    [notice, setNotice] = useState("");
  const [working, setWorking] = useState(false),
    [results, setResults] = useState<Result[]>([]);
  const [sample, setSample] = useState<string>(
    target?.id || restored?.sample || "",
  );
  const [method, setMethod] = useState<
    "phone" | "whatsapp" | "practice" | "batch"
  >(!target && restored?.whatsapp === true ? "whatsapp" : "phone");
  const whatsapp = method === "whatsapp";
  const dirty = input.some((row) => row.some(Boolean));
  const [storageError, setStorageError] = useState(false);
  useEffect(() => {
    try {
      if (
        batchLanguage ||
        dirty ||
        Object.values(templates).some(Boolean) ||
        groupName ||
        selected.length
      )
        sessionStorage.setItem(
          key,
          JSON.stringify({
            input,
            batchLanguage,
            templates,
            groupName,
            selected,
            reminder,
            sample,
            whatsapp,
          }),
        );
      else sessionStorage.removeItem(key);
      setStorageError(false);
    } catch {
      setStorageError(true);
    }
  }, [
    input,
    batchLanguage,
    templates,
    groupName,
    dirty,
    key,
    selected,
    reminder,
    sample,
    whatsapp,
  ]);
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
    let failed = false;
    const db = createClient();
    const sync = async () => {
      try {
        const { data, error } = await db.rpc("no_delivery_summary", {
          wid: w.owner_id,
        });
        if (error || !data) throw Error();
        if (active) {
          failed = false;
          setHistoryError("");
          setSummary(data);
        }
      } catch {
        if (active && !failed) {
          failed = true;
          setSummary(null);
          setHistoryError(issue("INV-002", "unavailable"));
        }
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

  useEffect(() => {
    if (demo) return;
    let active = true;
    async function loadChannels() {
      try {
        const res = await fetch("/api/utsending", { cache: "no-store" });
        if (!active) return;
        if (!res.ok) {
          setChannelError(responseIssue(res, "INV-003"));
          return;
        }
        const channels = await res.json();
        if (
          typeof channels?.sms !== "boolean" ||
          typeof channels?.email !== "boolean"
        )
          throw Error();
        if (active) setEnabled(channels);
      } catch {
        if (active) setChannelError(issue("INV-003", "network"));
      }
    }
    void loadChannels();
    return () => {
      active = false;
    };
  }, [demo]);
  // Bind the preview to recipient revisions and provider mode. Any change requires a fresh review.
  // An asynchronous provider check must never turn a rehearsal into a real send.

  const canBatch = !demo && enabled[channel];
  const bulk = method === "batch" || method === "practice";
  const live = method === "batch" && canBatch;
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
  const allowed = (g: Guest) =>
    !!recipient(g, channel) && owners.get(recipient(g, channel))?.length === 1;
  const ready = eligible.filter(allowed);
  const chosen = ready.filter((g) => selected.includes(g.id));
  const completed = guests.filter(
    (g) => selected.includes(g.id) && (reminder ? g.reminded_at : g.sent_at),
  ).length;
  const example = chosen.find((g) => g.id === sample) || chosen[0];
  const present = [...new Set(chosen.map(languageFor))] as GuestLanguage[];
  // The language being edited is always one that some chosen guest reads.
  const language = example ? languageFor(example) : (batchLanguage ?? "nb");
  function selectExampleLanguage(lang: GuestLanguage) {
    const match = chosen.find((g) => languageFor(g) === lang);
    if (match) setSample(match.id);
  }
  const custom = templates[language] ?? "";
  const setMessage = (text: string) =>
    setTemplates((old) => ({ ...old, [language]: text }));
  const version = JSON.stringify([
    w.revision,
    batchLanguage,
    present.map((l) => [l, templates[l] ?? ""]),
    channel,
    reminder,
    method,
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
      invitationPath(languageFor(g), (demo ? "demo-" : "") + g.token)
    );
  }
  function text(g: Guest) {
    const lang = languageFor(g);
    return invitationText(w, g, reminder, link(g), templates[lang] ?? "", lang);
  }
  async function send() {
    if (
      !chosen.length ||
      chosen.length > batchLimit ||
      version !== preview ||
      working
    )
      return;
    if (method === "practice") {
      setNotice(
        "Prøvevisning fullført · " +
          chosen.length +
          " personlige meldinger. Ingen SMS ble sendt. Gjestelisten er uendret.",
      );
      return;
    }
    if (
      !live ||
      !summary ||
      chosen.length > capacity ||
      expired ||
      !confirm(
        "Send " +
          chosen.length +
          " separate " +
          (channel === "sms" ? "SMS-er" : "e-poster") +
          " til " +
          chosen.reduce((n, g) => n + g.seats, 0) +
          " personer nå? Hver husstand får en privat lenke. Dette kan koste penger. Sjekk at mottakerne ønsker invitasjonen.",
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
          batchLanguage,
          templates: Object.fromEntries(
            present.map((l) => [l, templates[l] ?? ""]),
          ),
          channel,
          reminder,
          owner: w.owner_id,
          revision: w.revision,
          targets: chosen.map((g) => ({ id: g.id, revision: g.revision })),
        }),
      });
      if (res.status === 412) {
        setNotice("Ingen SMS sendt. Velg bare godkjente testnumre (maks 10).");
        return;
      }
      if (!res.ok) {
        setNotice(
          responseIssue(
            res,
            "INV-001",
            res.status === 401 || res.status === 403
              ? "Sjekk innlogging og tilgang før du prøver igjen."
              : res.status === 422
                ? "Delt kontakt i gjestelisten. Oppdater listen og kontroller alle grupper."
                : res.status === 429
                  ? "Utvalget overstiger grensen på 300 forsøk siste 24 timer. Velg færre eller prøv senere."
                  : res.status === 409
                    ? "Utsending stoppet. Sjekk tidligere utsendinger, svarfrist og dagsgrense, og oppdater listen."
                    : undefined,
          ),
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
      if (results.some((row) => row.state !== "accepted")) {
        const unknown = results.some((row) => row.state === "unknown");
        const problem = responseIssue(
          res,
          unknown ? "INV-004" : "INV-001",
          unknown
            ? undefined
            : "En eller flere meldinger ble avvist. Se status per mottaker.",
        );
        setNotice((previous) => previous + " " + problem);
      }
      setStep("follow");
      setSelected([]);
      document.dispatchEvent(new Event("visibilitychange"));
    } catch {
      setNotice(issue("INV-004", "unknown"));
    } finally {
      setWorking(false);
    }
  }
  return {
    completed,
    whatsapp,
    language,
    present,
    batchLanguage,
    setBatchLanguage,
    selectExampleLanguage,
    languageFor,
    text,
    method,
    setMethod,
    bulk,
    canBatch,
    channelError,
    historyError,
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
