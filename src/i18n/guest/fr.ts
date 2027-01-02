import type { GuestDictionary } from "./nb.ts";

// DRAFT: not yet reviewed by a native reader. Switched on before review at the owner's request; corrections welcome.
const fr: GuestDictionary = {
  message: {
    invite:
      "Bonjour {name} ! Nous nous marions le {date} et serions ravis de vous compter parmi nous ! Merci de répondre avant le {deadline} : {link} — {couple}",
    inviteMany:
      "Bonjour {name} ! Nous nous marions le {date} et serions ravis de vous compter parmi nous ! Merci de répondre avant le {deadline} : {link} — {couple}",
    reminder:
      "Bonjour {name} ! Petit rappel : notre mariage a lieu le {date}. Merci de répondre avant le {deadline} : {link} — {couple}",
    reminderMany:
      "Bonjour {name} ! Petit rappel : notre mariage a lieu le {date}. Merci de répondre avant le {deadline} : {link} — {couple}",
    subject: "Mariage · {couple}",
    you: "vous",
    youMany: "vous",
    dateUnknown: "Date à confirmer",
  },
};
export default fr;
