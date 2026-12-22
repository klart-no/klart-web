import Planner from "@/components/wedding/Planner";
import { createAdminClient } from "@/lib/supabase/admin";
export const metadata = {
  title: "Mitt bryllup | NordicOccasions",
  robots: { index: false },
};
export const dynamic = "force-dynamic";
// Do not invite sign-ups until the private RSVP function exists and is reachable.
async function available() {
  if (
    !process.env.NEXT_PUBLIC_SUPABASE_URL ||
    !process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ||
    !process.env.SUPABASE_SERVICE_ROLE_KEY
  )
    return false;
  try {
    const { error } = await createAdminClient()
      .rpc("no_invitation", { p_token: null })
      .abortSignal(AbortSignal.timeout(4000));
    return !error;
  } catch {
    return false;
  }
}
export default async function WeddingPage() {
  return <Planner configured={await available()} />;
}
