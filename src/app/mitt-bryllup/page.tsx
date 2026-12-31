import { issue } from "@/lib/diagnostics";
import Planner, { PlannerDemo } from "@/components/wedding/Planner";
import { createAdminClient } from "@/lib/supabase/admin";
export const metadata = {
  title: "Mitt bryllup | NordicOccasions",
  robots: { index: false },
};
export const dynamic = "force-dynamic";
// Do not invite sign-ups until the private RSVP function exists and is reachable.
async function availabilityError() {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  )
    return issue("PLAN-006", "configuration");
  try {
    const { error } = await createAdminClient()
      .rpc("no_invitation", { p_token: null })
      .abortSignal(AbortSignal.timeout(4000));
    return error ? issue("PLAN-006", "database") : null;
  } catch {
    return issue("PLAN-006", "unavailable");
  }
}
export default async function WeddingPage({
  searchParams,
}: {
  searchParams: Promise<{ demo?: string }>;
}) {
  if ((await searchParams).demo === "1") return <PlannerDemo />;
  const error = await availabilityError();
  return (
    <>
      {error && (
        <p role="alert" className="mb-4 text-center">
          {error}
        </p>
      )}
      <Planner configured={!error} />
    </>
  );
}
