"use server";
import { after } from "next/server";
import { createClient } from "@/lib/supabase/server";
import { alertParticipant } from "./alerts";
import { problem, type Act } from "./model";

type Change = {
  thread: string;
  version: number;
  action: Parameters<Act>[0];
  payload: Record<string, string>;
};
type Inquiry = { listing?: string; bid?: string; day: string; brief: string };

// Keep all writes on the user's session. Delivery happens only after a successful RPC.
export async function saveBooking(input: Change | Inquiry) {
  const db = await createClient();
  const {
    data: { user },
  } = await db.auth.getUser();
  if (!user?.email_confirmed_at)
    return "Logg inn med en bekreftet e-postadresse først.";
  if ("thread" in input) {
    const { thread, version, action, payload } = input;
    const { error } = await db.rpc("no_booking_act", {
      thread,
      version,
      action,
      payload,
    });
    if (error) return problem(error);
    if (action !== "read")
      after(() => alertParticipant(thread, user.id, version + 1));
  } else {
    const { listing, bid, day, brief } = input;
    const { data, error } = await db.rpc("no_booking_begin", {
      payload: { listing, bid, day, brief },
    });
    if (error) return problem(error);
    if (data) after(() => alertParticipant(data, user.id, 0));
  }
  return null;
}
