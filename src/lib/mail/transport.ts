import "server-only";
import { render, type Notice } from "./render";
export async function post(
  email: string,
  idempotencyKey: string,
  notice: Notice,
) {
  const key = process.env.SUPPLIER_RESEND_API_KEY;
  if (!key) return null;
  try {
    const response = await fetch("https://api.resend.com/emails", {
      method: "POST",
      signal: AbortSignal.timeout(6000),
      redirect: "error",
      headers: {
        Authorization: "Bearer " + key,
        "Content-Type": "application/json",
        "Idempotency-Key": idempotencyKey,
      },
      body: JSON.stringify({
        from: "NordicOccasions <noreply@mail.nordicoccasions.no>",
        to: [email],
        ...render(notice),
      }),
    });
    if (!response.ok) return null;
    const { id } = await response.json();
    return typeof id === "string" && id ? id : null;
  } catch {
    return null;
  }
}
