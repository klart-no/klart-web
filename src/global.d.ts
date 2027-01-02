import type nb from "./i18n/messages/nb.json";
import type { Locale } from "./i18n/languages";

// Makes t("Calendar.title") check the key against the Norwegian source texts.
declare module "next-intl" {
  interface AppConfig {
    Locale: Locale;
    Messages: typeof nb;
  }
}
