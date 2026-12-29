import { createClient } from "@supabase/supabase-js";
// Never replace a planner or supplier session when opening an email on a shared device.
export function isolatedClient(purpose: "signup" | "recovery") {
  return createClient(
    process.env.NEXT_PUBLIC_SUPABASE_URL!,
    process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY!,
    {
      auth: {
        storageKey: "no-email-" + purpose,
        persistSession: false,
        autoRefreshToken: false,
        detectSessionInUrl: false,
      },
    },
  );
}
