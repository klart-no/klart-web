import { createAdminClient } from "@/lib/supabase/admin";
import { NextResponse } from "next/server";
export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  if (
    !body ||
    typeof body.token !== "string" ||
    !/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(body.token) ||
    (body.count !== undefined &&
      (!Number.isInteger(body.count) ||
        body.count < 0 ||
        body.count > 12 ||
        typeof body.note !== "string" ||
        body.note.length > 500))
  )
    return NextResponse.json(null, { status: 400 });
  try {
    const { data, error } = await createAdminClient().rpc("no_invitation", {
      p_token: body.token,
      p_count: body.count ?? null,
      p_note: body.count === undefined ? "" : body.note,
    });
    if (error) return NextResponse.json(null, { status: 503 });
    return NextResponse.json(data, {
      status: data ? 200 : 404,
      headers: { "Cache-Control": "private,no-store" },
    });
  } catch {
    return NextResponse.json(null, { status: 503 });
  }
}
