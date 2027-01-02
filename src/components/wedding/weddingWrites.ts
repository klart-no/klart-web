/** Save a plan or guest under the active owner. All writes use the same busy lock and revision guard supplied by Session. */
"use client";
import type { Code } from "@/lib/diagnostics";
import type { createClient } from "@/lib/supabase/client";
import {
  fromRow,
  demoKey,
  preservePeople,
  type Guest,
  type GuestAction,
  type Wedding,
} from "../../lib/wedding.ts";
import type { useWeddingSync } from "./useWeddingSync";
// A reply registered by hand gets a timestamp, just like one sent through the QR code.
const repliedAt = (g: Guest) =>
  g.attending === null ? null : new Date().toISOString();
export function weddingWrites(
  db: ReturnType<typeof createClient> | null,
  sync: Pick<
    ReturnType<typeof useWeddingSync>,
    "plan" | "setPlan" | "lastSavedRevision" | "target" | "demo"
  >,
  run: (fn: () => Promise<void>, code: Code) => Promise<boolean>,
) {
  const { plan, setPlan, lastSavedRevision, target, demo } = sync;
  function save(wedding: Wedding) {
    return run(
      async () => {
        if (!demo && db) {
          const updates = Object.fromEntries(
            Object.entries(wedding).filter(
              ([k, v]) =>
                k !== "revision" &&
                k !== "owner_id" &&
                (!plan || v !== plan.wedding[k as keyof Wedding]),
            ),
          );
          const { data, error } = plan
            ? await db
                .from("no_weddings")
                .update(updates)
                .eq("owner_id", target)
                .eq("revision", wedding.revision ?? 0)
                .select("*")
                .single()
            : await db
                .from("no_weddings")
                .insert({
                  ...wedding,
                  event_date: wedding.event_date || null,
                  owner_id: target,
                })
                .select("*")
                .single();
          if (error)
            throw Error(
              error.code === "PGRST116" || error.code === "23505"
                ? "conflict"
                : "failed",
            );
          lastSavedRevision.current = data.revision;
          wedding = fromRow(data);
        }
        if (demo)
          localStorage.setItem(
            demoKey,
            JSON.stringify({ wedding, guests: plan?.guests ?? [] }),
          );
        setPlan((old) => ({ wedding, guests: old?.guests ?? [] }));
      },
      plan &&
        (wedding.costs !== plan.wedding.costs ||
          wedding.budget !== plan.wedding.budget)
        ? "BUD-001"
        : "PLAN-002",
    );
  }
  function importGuests(rows: Guest[]) {
    return run(async () => {
      if (!plan || !rows.length || plan.guests.length + rows.length > 1000)
        throw Error();
      if (!demo && db) {
        const { data, error } = await db
          .from("no_guests")
          .insert(rows.map((g) => ({ ...g, owner_id: target })))
          .select("*");
        if (error || data.length !== rows.length) throw Error();
        // Keep the server-assigned guest revisions and seat identifiers immediately.
        rows = data;
      }
      const next = { ...plan, guests: [...plan.guests, ...rows] };
      if (demo) localStorage.setItem(demoKey, JSON.stringify(next));
      setPlan(next);
    }, "GUEST-003");
  }
  function change(guest: Guest, action: GuestAction) {
    return run(async () => {
      if (!plan) throw Error();
      if (
        guest.invitation_no &&
        plan.guests.some(
          (g) => g.id !== guest.id && g.invitation_no === guest.invitation_no,
        )
      )
        throw Error();
      if (!demo && db) {
        const table = db.from("no_guests");
        const patch =
          action === "renew"
            ? { token: guest.token, sent_at: null, reminded_at: null }
            : action === "delivery"
              ? {
                  sent_at: guest.sent_at ?? null,
                  reminded_at: guest.reminded_at ?? null,
                }
              : {
                  guest_name: guest.guest_name,
                  invitation_no: guest.invitation_no ?? null,
                  seats: guest.seats,
                  attending: guest.attending,
                  note: guest.note,
                  circle: guest.circle,
                  language: guest.language ?? "nb",
                  phone: guest.phone,
                  email: guest.email,
                  members: guest.members,
                  ...(guest.attending !==
                  plan.guests.find((x) => x.id === guest.id)?.attending
                    ? { replied_at: repliedAt(guest) }
                    : {}),
                };
        const op =
          action === "add"
            ? table.insert({
                ...guest,
                owner_id: target,
                replied_at: repliedAt(guest),
              })
            : (action === "remove" ? table.delete() : table.update(patch))
                .eq("owner_id", target)
                .eq("id", guest.id)
                .eq("revision", guest.revision ?? 0);
        const { error, data } = await op.select("*").single();
        if (error)
          throw Error(error.code === "PGRST116" ? "conflict" : "failed");
        guest = data;
      } else {
        const previous = plan.guests.find((g) => g.id === guest.id);
        if (previous && action === "edit" && guest.members)
          guest = {
            ...guest,
            members: preservePeople(previous, guest.members),
          };
        guest = { ...guest, revision: (guest.revision || 0) + 1 };
      }
      // "renew" and "edit" both replace the guest in the list.
      const guests =
        action === "add"
          ? [...plan.guests, guest]
          : action === "remove"
            ? plan.guests.filter((g) => g.id !== guest.id)
            : plan.guests.map((g) => (g.id === guest.id ? guest : g));
      const next = { ...plan, guests };
      if (demo) localStorage.setItem(demoKey, JSON.stringify(next));
      setPlan(next);
    }, "GUEST-001");
  }
  return { save, change, importGuests };
}
