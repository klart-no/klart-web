import { defineRouting } from "next-intl/routing";
import { defaultLocale, locales } from "./languages";

// Norwegian keeps today's addresses (/dj). Other languages get a prefix (/en/dj),
// so no existing link, bookmark or email breaks.
export const routing = defineRouting({
  locales,
  defaultLocale,
  localePrefix: "as-needed",
});
