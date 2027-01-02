import type { GuestDictionary } from "./nb.ts";

// DRAFT: not yet reviewed by a native reader. Switched on before review at the owner's request; corrections welcome.
const de: GuestDictionary = {
  message: {
    invite:
      "Hallo {name}! Wir heiraten am {date} und würden uns sehr freuen, wenn du dabei bist! Bitte antworte bis {deadline}: {link} — {couple}",
    inviteMany:
      "Hallo {name}! Wir heiraten am {date} und würden uns sehr freuen, wenn ihr dabei seid! Bitte antwortet bis {deadline}: {link} — {couple}",
    reminder:
      "Hallo {name}! Eine kleine Erinnerung an unsere Hochzeit am {date}. Bitte antworte bis {deadline}: {link} — {couple}",
    reminderMany:
      "Hallo {name}! Eine kleine Erinnerung an unsere Hochzeit am {date}. Bitte antwortet bis {deadline}: {link} — {couple}",
    subject: "Hochzeit · {couple}",
    you: "du",
    youMany: "ihr",
    dateUnknown: "Datum folgt",
  },
};
export default de;
