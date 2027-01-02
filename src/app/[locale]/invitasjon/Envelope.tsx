import { useState } from "react";
import styles from "./envelope.module.css";
import { guestPage } from "@/lib/guestMessages";
import { directionOf, type GuestLanguage } from "@/i18n/languages";

export default function Envelope({
  language,
  guest,
  couple,
  onOpen,
}: {
  language: GuestLanguage;
  guest: string;
  couple: string;
  onOpen: () => void;
}) {
  const t = guestPage(language);
  const [opening, setOpening] = useState(false);
  const initials = couple
    .split(/\s+(?:og|and)\s+|&/i)
    .map((s) => Array.from(s.trim())[0])
    .filter(Boolean)
    .slice(0, 2)
    .join(" · ");
  return (
    <button
      type="button"
      lang={language}
      dir={directionOf(language)}
      className={styles.stage}
      data-opening={opening}
      onClick={() => {
        if (opening) return;
        if (matchMedia("(prefers-reduced-motion: reduce)").matches)
          return onOpen();
        setOpening(true);
        window.setTimeout(onOpen, 800);
      }}
    >
      <span className={styles.kicker}>{t.kicker}</span>
      <span className="max-w-full break-words font-serif text-3xl sm:text-4xl">
        {guest}
      </span>
      <span className={styles.envelope} aria-hidden="true">
        <span className={styles.letter}>
          <i>{couple}</i>
        </span>
        <span className={styles.pocket} />
        <span className={styles.flap} />
        <span className={styles.seal}>{initials || "♡"}</span>
      </span>
      <span className="text-sm font-medium tracking-wide">{t.tapToOpen}</span>
    </button>
  );
}
