// Texts the guest sees. Norwegian is the source: every other language has the
// same keys, or leaves some out and falls back to English.
const nb = {
  message: {
    // "Many" is used when the invitation goes to a household or a couple.
    invite:
      "Hei {name}! Vi gifter oss {date} og håper du vil feire med oss. Svar innen {deadline}: {link} Hilsen {couple}",
    inviteMany:
      "Hei {name}! Vi gifter oss {date} og håper dere vil feire med oss. Svar innen {deadline}: {link} Hilsen {couple}",
    reminder:
      "Hei {name}! En liten påminnelse om bryllupet vårt {date}. Svar innen {deadline}: {link} Hilsen {couple}",
    reminderMany:
      "Hei {name}! En liten påminnelse om bryllupet vårt {date}. Svar innen {deadline}: {link} Hilsen {couple}",
    subject: "Bryllup · {couple}",
    you: "du",
    youMany: "dere",
    dateUnknown: "",
  },
};
export default nb;
export type GuestDictionary = typeof nb;
