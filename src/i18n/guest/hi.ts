import type { GuestDictionary } from "./nb.ts";

// DRAFT: not yet reviewed by a native reader. Switched on before review at the owner's request; corrections welcome.
const hi: GuestDictionary = {
  message: {
    invite:
      "नमस्ते {name}! हम {date} को शादी कर रहे हैं और चाहते हैं कि आप हमारे साथ शामिल हों! कृपया {deadline} तक जवाब दें: {link} — {couple}",
    inviteMany:
      "नमस्ते {name}! हम {date} को शादी कर रहे हैं और चाहते हैं कि आप हमारे साथ शामिल हों! कृपया {deadline} तक जवाब दें: {link} — {couple}",
    reminder:
      "नमस्ते {name}! {date} को होने वाली हमारी शादी की एक छोटी-सी याद दिलाने वाली बात। कृपया {deadline} तक जवाब दें: {link} — {couple}",
    reminderMany:
      "नमस्ते {name}! {date} को होने वाली हमारी शादी की एक छोटी-सी याद दिलाने वाली बात। कृपया {deadline} तक जवाब दें: {link} — {couple}",
    subject: "शादी · {couple}",
    you: "आप",
    youMany: "आप",
    dateUnknown: "तारीख़ बाद में बताई जाएगी",
  },
};
export default hi;
