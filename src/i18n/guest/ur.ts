import type { GuestDictionary } from "./nb.ts";

// DRAFT: not yet reviewed by a native reader. Switched on before review at the owner's request; corrections welcome.
// Urdu is written right to left.
const ur: GuestDictionary = {
  message: {
    invite:
      "السلام علیکم {name}! ہم {date} کو شادی کر رہے ہیں اور چاہتے ہیں کہ آپ ہمارے ساتھ شریک ہوں! براہِ کرم {deadline} تک جواب دیجیے: {link} — {couple}",
    inviteMany:
      "السلام علیکم {name}! ہم {date} کو شادی کر رہے ہیں اور چاہتے ہیں کہ آپ ہمارے ساتھ شریک ہوں! براہِ کرم {deadline} تک جواب دیجیے: {link} — {couple}",
    reminder:
      "السلام علیکم {name}! {date} کو ہماری شادی کے بارے میں ایک مختصر یاد دہانی۔ براہِ کرم {deadline} تک جواب دیجیے: {link} — {couple}",
    reminderMany:
      "السلام علیکم {name}! {date} کو ہماری شادی کے بارے میں ایک مختصر یاد دہانی۔ براہِ کرم {deadline} تک جواب دیجیے: {link} — {couple}",
    subject: "شادی · {couple}",
    you: "آپ",
    youMany: "آپ",
    dateUnknown: "تاریخ بعد میں بتائی جائے گی",
  },
};
export default ur;
