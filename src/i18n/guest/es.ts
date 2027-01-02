import type { GuestDictionary } from "./nb.ts";

// DRAFT: not yet reviewed by a native reader. Switched on before review at the owner's request; corrections welcome.
const es: GuestDictionary = {
  message: {
    invite:
      "¡Hola {name}! Nos casamos el {date} y nos encantaría que nos acompañes. Por favor, confirma antes del {deadline}: {link} — {couple}",
    inviteMany:
      "¡Hola {name}! Nos casamos el {date} y nos encantaría que nos acompañen. Por favor, confirmen antes del {deadline}: {link} — {couple}",
    reminder:
      "¡Hola {name}! Un pequeño recordatorio de nuestra boda el {date}. Por favor, confirma antes del {deadline}: {link} — {couple}",
    reminderMany:
      "¡Hola {name}! Un pequeño recordatorio de nuestra boda el {date}. Por favor, confirmen antes del {deadline}: {link} — {couple}",
    subject: "Boda · {couple}",
    you: "tú",
    youMany: "ustedes",
    dateUnknown: "Fecha por confirmar",
  },
};
export default es;
