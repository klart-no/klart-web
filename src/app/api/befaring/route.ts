import { NextResponse } from "next/server";
import { validateBefaring } from "@/lib/befaring";
import { getVenue } from "@/lib/venues";

// Tar imot befaringsforespørsler.

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const result = validateBefaring(body);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  const venue = getVenue(result.data.venueSlug);
  if (!venue) {
    return NextResponse.json({ error: "Ukjent lokale" }, { status: 404 });
  }

  return NextResponse.json({ ok: true, preview: true });
}
