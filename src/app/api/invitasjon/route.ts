import { guestView } from "@/lib/guestAccess";
/** Validate household replies and pass them to no_rsvp. The token identifies the household. */
import { failureResponse } from "@/lib/diagnostics";
import { validMembers } from "@/lib/wedding";
import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const code = body?.count === undefined ? "RSVP-002" : "RSVP-001";
  if (
    !body ||
    typeof body.token !== "string" ||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(body.token) ||
    (body.count !== undefined &&
      (!Number.isInteger(body.count) ||
        !Number.isInteger(body.revision) ||
        !validMembers(body.members, body.count) ||
        body.count < 0 ||
        body.count > 12 ||
        typeof body.note !== "string" ||
        body.note.length > 500))
  )
    return NextResponse.json(null, { status: 400 });
  try {
    const { data, error } = await createAdminClient().rpc("no_rsvp", {
      code: body.token,
      expected: body.revision ?? null,
      persons:
        body.count === undefined
          ? []
          : body.members.map((m: import("@/lib/wedding").Member) => ({
              slot: m.slot,
              name: m.name,
              allergy: m.allergy,
              diet: m.diet,
              consent: m.consent,
            })),
      amount: body.count ?? null,
      greeting_text: body.count === undefined ? "" : body.note,
    });
    if (error) return failureResponse(code, 503, "database");
    const view = guestView(data);
    if (!view)
      return NextResponse.json(null, {
        status: body.count !== undefined ? 409 : 404,
      });
    return NextResponse.json(view, {
      headers: { "Cache-Control": "private,no-store" },
    });
  } catch {
    return failureResponse(code, 503);
  }
}
