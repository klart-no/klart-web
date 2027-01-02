import type { GuestDictionary } from "./nb.ts";

// DRAFT: not yet reviewed by a native reader. Switched on before review at the owner's request; corrections welcome.
const ta: GuestDictionary = {
  message: {
    invite:
      "வணக்கம் {name}! நாங்கள் {date} அன்று திருமணம் செய்துகொள்கிறோம். நீங்கள் எங்களுடன் கலந்துகொள்ள வேண்டும் என்று விரும்புகிறோம்! தயவுசெய்து {deadline} க்குள் பதிலளியுங்கள்: {link} — {couple}",
    inviteMany:
      "வணக்கம் {name}! நாங்கள் {date} அன்று திருமணம் செய்துகொள்கிறோம். நீங்கள் எங்களுடன் கலந்துகொள்ள வேண்டும் என்று விரும்புகிறோம்! தயவுசெய்து {deadline} க்குள் பதிலளியுங்கள்: {link} — {couple}",
    reminder:
      "வணக்கம் {name}! {date} அன்று நடைபெறும் எங்கள் திருமணத்தைப் பற்றிய ஒரு சிறிய நினைவூட்டல். தயவுசெய்து {deadline} க்குள் பதிலளியுங்கள்: {link} — {couple}",
    reminderMany:
      "வணக்கம் {name}! {date} அன்று நடைபெறும் எங்கள் திருமணத்தைப் பற்றிய ஒரு சிறிய நினைவூட்டல். தயவுசெய்து {deadline} க்குள் பதிலளியுங்கள்: {link} — {couple}",
    subject: "திருமணம் · {couple}",
    you: "நீங்கள்",
    youMany: "நீங்கள்",
    dateUnknown: "தேதி உறுதிசெய்யப்படும்",
  },
};
export default ta;
