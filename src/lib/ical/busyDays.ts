import ICAL from "ical.js";

// Turns the text of an iCalendar feed into the whole days a supplier is busy.
// Only dates leave this file: titles, descriptions, attendees and places are
// never copied anywhere, and the error carries a code, never feed content.

export type FeedErrorCode =
  | "url"
  | "blocked"
  | "dns"
  | "timeout"
  | "size"
  | "status"
  | "redirects"
  | "format"
  | "limit";

export class FeedError extends Error {
  code: FeedErrorCode;
  constructor(code: FeedErrorCode) {
    super(code);
    this.name = "FeedError";
    this.code = code;
  }
}

export const defaultZone = "Europe/Oslo";

const DAY = 86_400_000;
const maxEvents = 10_000;
const maxOccurrences = 20_000;

type Window = { from: string; to: string; zone?: string };

const zoneFormats = new Map<string, Intl.DateTimeFormat>();
function zoneFormat(zone: string) {
  let f = zoneFormats.get(zone);
  if (!f) {
    f = new Intl.DateTimeFormat("en-US", {
      timeZone: zone,
      hourCycle: "h23",
      year: "numeric",
      month: "numeric",
      day: "numeric",
      hour: "numeric",
      minute: "numeric",
      second: "numeric",
    });
    zoneFormats.set(zone, f);
  }
  return f;
}

function validZone(zone: string) {
  try {
    zoneFormat(zone);
    return true;
  } catch {
    return false;
  }
}

// What a clock in `zone` shows at this instant, expressed as if it were UTC.
function wallAt(instant: number, zone: string) {
  const p: Record<string, number> = {};
  for (const part of zoneFormat(zone).formatToParts(new Date(instant))) {
    if (part.type !== "literal") p[part.type] = Number(part.value);
  }
  return Date.UTC(p.year, p.month - 1, p.day, p.hour, p.minute, p.second);
}

// The instant at which a clock in `zone` shows this wall time.
function instantOf(wall: number, zone: string) {
  let guess = wall - (wallAt(wall, zone) - wall);
  guess = wall - (wallAt(guess, zone) - guess);
  return guess;
}

function wallOfParts(t: ICAL.Time) {
  return Date.UTC(t.year, t.month - 1, t.day, t.hour, t.minute, t.second);
}

// Normalises any iCalendar time to "wall clock in the supplier's own zone".
function toWall(t: ICAL.Time, tzid: string | null, zone: string) {
  if (t.isDate) return Date.UTC(t.year, t.month - 1, t.day);
  const kind = t.zone?.tzid;
  if (kind === "UTC") return wallAt(wallOfParts(t), zone);
  if (kind && kind !== "floating") return wallAt(t.toUnixTime() * 1000, zone);
  // ical.js drops a TZID it has no VTIMEZONE for; use the name if we know it.
  if (tzid && validZone(tzid)) {
    return wallAt(instantOf(wallOfParts(t), tzid), zone);
  }
  return wallOfParts(t); // floating, or a zone name we cannot read
}

function dayString(day: number) {
  return new Date(day * DAY).toISOString().slice(0, 10);
}

function dayNumber(date: string) {
  const ms = Date.parse(`${date}T00:00:00Z`);
  if (Number.isNaN(ms)) throw new FeedError("format");
  return Math.floor(ms / DAY);
}

function tzidOf(component: ICAL.Component, name: string) {
  const value = component.getFirstProperty(name)?.getParameter("tzid");
  return typeof value === "string" ? value : null;
}

function blocks(component: ICAL.Component) {
  const status = String(component.getFirstPropertyValue("status") ?? "");
  const transp = String(component.getFirstPropertyValue("transp") ?? "");
  return (
    status.toUpperCase() === "CANCELLED" || transp.toUpperCase() === "TRANSPARENT"
  );
}

export function busyDays(feed: string, window: Window): string[] {
  const zone = window.zone ?? defaultZone;
  if (!validZone(zone)) throw new FeedError("format");
  const first = dayNumber(window.from);
  const last = dayNumber(window.to);
  if (last < first) return [];

  const days = new Set<number>();
  const mark = (item: ICAL.Component, start: ICAL.Time, end: ICAL.Time) => {
    if (blocks(item)) return;
    const startWall = toWall(start, tzidOf(item, "dtstart"), zone);
    const endWall = toWall(
      end,
      tzidOf(item, "dtend") ?? tzidOf(item, "dtstart"),
      zone,
    );
    const from = Math.floor(startWall / DAY);
    // The end of an event is exclusive: ending at midnight does not claim
    // the next day. An event with no length still claims its own day.
    const to = endWall > startWall ? Math.floor((endWall - 1) / DAY) : from;
    for (let d = Math.max(from, first); d <= Math.min(to, last); d++) days.add(d);
  };

  let root: ICAL.Component;
  try {
    if (!/^\s*BEGIN:VCALENDAR/i.test(feed)) throw new FeedError("format");
    root = new ICAL.Component(ICAL.parse(feed));
  } catch (error) {
    if (error instanceof FeedError) throw error;
    throw new FeedError("format");
  }

  // The zone registry is global; parsing is synchronous, so registering and
  // clearing inside one call cannot mix two feeds.
  try {
    for (const vtz of root.getAllSubcomponents("vtimezone")) {
      ICAL.TimezoneService.register(vtz);
    }

    const parts = root.getAllSubcomponents("vevent");
    if (parts.length > maxEvents) throw new FeedError("limit");

    const masters = new Map<string, ICAL.Event>();
    const overrides: ICAL.Event[] = [];
    const singles: ICAL.Event[] = [];
    for (const part of parts) {
      const event = new ICAL.Event(part);
      if (!part.hasProperty("dtstart")) continue;
      if (event.isRecurrenceException()) overrides.push(event);
      else if (event.isRecurring() && event.uid) masters.set(event.uid, event);
      else singles.push(event);
    }
    // An override whose series is missing from the feed is a plain event.
    for (const exception of overrides) {
      const master = masters.get(exception.uid);
      if (master) master.relateException(exception);
      else singles.push(exception);
    }

    for (const event of singles) {
      mark(event.component, event.startDate, event.endDate);
    }

    let count = 0;
    for (const event of masters.values()) {
      const iterator = event.iterator();
      for (let next = iterator.next(); next; next = iterator.next()) {
        if (++count > maxOccurrences) throw new FeedError("limit");
        const one = event.getOccurrenceDetails(next);
        const startWall = toWall(
          one.startDate,
          tzidOf(one.item.component, "dtstart") ?? tzidOf(event.component, "dtstart"),
          zone,
        );
        if (Math.floor(startWall / DAY) > last) break;
        mark(one.item.component, one.startDate, one.endDate);
      }
    }
  } catch (error) {
    if (error instanceof FeedError) throw error;
    throw new FeedError("format");
  } finally {
    ICAL.TimezoneService.reset();
  }

  return [...days].sort((a, b) => a - b).map(dayString);
}
