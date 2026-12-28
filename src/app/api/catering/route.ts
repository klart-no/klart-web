/** Resolve a shared kitchen link through no_kitchen and project meal needs and seat information. */
import { failureResponse } from "@/lib/diagnostics";
import { createAdminClient } from "@/lib/supabase/admin";
import { meals, serviceMap } from "@/lib/wedding";
export async function POST(req: Request) {
  try {
    const { token } = await req.json();
    if (
      typeof token !== "string" ||
      !/^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(token)
    )
      return new Response(null, { status: 400 });
    const { data, error } = await createAdminClient().rpc("no_kitchen", {
      code: token,
    });
    if (error) return failureResponse("FOOD-001", 503, "database");
    if (!data) return new Response(null, { status: 404 });
    return Response.json(
      {
        date: data.date,
        total: data.total,
        until: data.until,
        map: serviceMap(data.seating),
        food: meals(data.rows, data.seating),
      },
      { headers: { "Cache-Control": "no-store, private" } },
    );
  } catch {
    return failureResponse("FOOD-001", 503);
  }
}
