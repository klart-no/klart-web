export type Confirmation = {
  email: string;
  retryAt: number;
  reason: "signup" | "waiting" | "unconfirmed";
};

type AuthIssue = { status?: number; code?: string; message: string };

export function retrySeconds(error?: AuthIssue) {
  // Supabase sometimes includes the remaining per-address delay in the response.
  const seconds = error?.message.match(/after (\d+) seconds?\b/i)?.[1];
  return seconds && Number(seconds) > 0 ? Number(seconds) : 60;
}

export function confirmationFor(
  email: string,
  signup: boolean,
  error: AuthIssue | null,
  hasSession: boolean,
  now: number,
): Confirmation | null {
  if (hasSession) return null;
  if (!error && signup)
    return { email, reason: "signup", retryAt: now + 60000 };
  if (error?.code === "email_not_confirmed")
    return { email, reason: "unconfirmed", retryAt: now };
  if (
    signup &&
    error?.status === 429 &&
    error.code === "over_email_send_rate_limit"
  ) {
    return {
      email,
      reason: "waiting",
      retryAt: now + retrySeconds(error) * 1000,
    };
  }
  return null;
}
