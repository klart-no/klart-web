import { busyDays, FeedError, type FeedErrorCode } from "./busyDays.ts";
import { fetchFeed } from "./fetchFeed.ts";
import { open, SecretError, type Keyring } from "./secret.ts";

// One synchronisation of one supplier's calendar link: open the stored link,
// fetch the feed, keep only the busy days and hand them to the store. The
// store is a parameter so the logic can be tested without a database or the
// network. A failure leaves the previous days untouched and is reported as a
// short code, never as text from the feed or the link.

export type SyncFailure = FeedErrorCode | "key" | "other";

export type SyncStore = {
  apply(from: string, to: string, days: string[]): Promise<void>;
  failed(code: SyncFailure): Promise<void>;
};

export type SyncResult =
  | { ok: true; days: number }
  | { ok: false; code: SyncFailure };

// How far ahead the days are kept. The database accepts at most 800 days.
export const windowDays = 548;

const oslo = new Intl.DateTimeFormat("sv-SE", {
  timeZone: "Europe/Oslo",
  year: "numeric",
  month: "2-digit",
  day: "2-digit",
});

export function syncWindow(now: Date): { from: string; to: string } {
  const from = oslo.format(now);
  const end = new Date(`${from}T00:00:00Z`);
  end.setUTCDate(end.getUTCDate() + windowDays);
  return { from, to: end.toISOString().slice(0, 10) };
}

export async function syncFeed(input: {
  listing: string;
  sealed: string;
  ring: Keyring;
  store: SyncStore;
  now?: Date;
  fetch?: (url: string) => Promise<string>;
}): Promise<SyncResult> {
  const fetchText = input.fetch ?? ((url: string) => fetchFeed(url));
  const window = syncWindow(input.now ?? new Date());
  let code: SyncFailure;
  let days: string[];
  try {
    const url = open(input.sealed, input.listing, input.ring);
    days = busyDays(await fetchText(url), window);
    code = "other";
  } catch (error) {
    if (error instanceof FeedError) code = error.code;
    else if (error instanceof SecretError) code = "key";
    else code = "other";
    await input.store.failed(code);
    return { ok: false, code };
  }
  try {
    await input.store.apply(window.from, window.to, days);
  } catch {
    // The days were not replaced. Say so, but keep the last good ones.
    await input.store.failed("other").catch(() => {});
    return { ok: false, code: "other" };
  }
  return { ok: true, days: days.length };
}

// What the supplier is told. Plain advice for what they can fix themselves.
export function syncAdvice(code: SyncFailure): string {
  switch (code) {
    case "url":
      return "Lenken ser ikke riktig ut. Lim inn hele iCal-lenken (https://…) fra kalenderen din.";
    case "blocked":
      return "Lenken peker til en adresse vi ikke kan hente fra. Bruk den offentlige iCal-lenken fra Google, Outlook eller Apple.";
    case "dns":
      return "Fant ikke nettstedet i lenken. Sjekk at lenken er kopiert helt.";
    case "status":
      return "Kalenderen svarte ikke med en kalenderfil. Lenken kan være slått av eller byttet ut. Lag en ny i kalenderen din.";
    case "format":
      return "Lenken ga ikke en gyldig kalender. Sjekk at det er iCal-lenken (slutter ofte på .ics).";
    case "timeout":
    case "size":
    case "redirects":
    case "limit":
      return "Kalenderen er for stor eller treg til å hente. Prøv igjen senere.";
    default:
      return "Kunne ikke hente kalenderen akkurat nå. Prøv igjen senere.";
  }
}
