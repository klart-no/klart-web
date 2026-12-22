import { NextResponse } from "next/server";
import { validateRentalRequest } from "@/lib/rentalRequest";

// Tar imot leieforespørsler (utstyr og bryllupsbil i samme bestilling).

export async function POST(req: Request) {
  const body = await req.json().catch(() => null);
  const result = validateRentalRequest(body);
  if (!result.ok) {
    return NextResponse.json({ error: result.error }, { status: 400 });
  }

  return NextResponse.json({ ok: true, preview: true });
}
