import { createLimiter, receiveReport } from "@/lib/failureReport";

// Up to 120 reports a minute per server instance keeps a faulty page from flooding the logs.
const allowed = createLimiter(120, 60_000);

export async function POST(req: Request) {
  return receiveReport(req, allowed);
}
