import type { GuestDictionary } from "./nb.ts";

const en: GuestDictionary = {
  message: {
    invite:
      "Hi {name}! We’re getting married on {date} and would love you to join us! Please let us know who can attend and about any allergies by {deadline}: {link} — {couple}",
    inviteMany:
      "Hi {name}! We’re getting married on {date} and would love you to join us! Please let us know who can attend and about any allergies by {deadline}: {link} — {couple}",
    reminder:
      "Hi {name}! Just a reminder about our wedding on {date}. Please RSVP by {deadline}: {link} — {couple}",
    reminderMany:
      "Hi {name}! Just a reminder about our wedding on {date}. Please RSVP by {deadline}: {link} — {couple}",
    subject: "Wedding · {couple}",
    you: "you",
    youMany: "you",
    dateUnknown: "Date to be confirmed",
  },
};
export default en;
