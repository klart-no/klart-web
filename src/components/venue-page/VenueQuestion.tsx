"use client";
import { useState } from "react";
import { todayIso } from "@/lib/dates";
import { fieldClass, labelClass } from "@/components/ui/formStyles";
import { useLocale, useTranslations } from "next-intl";
import { formatDate } from "@/lib/format";
export default function VenueQuestion({
  name,
  capacity,
  date,
}: {
  name: string;
  capacity: number;
  date?: string;
}) {
  const t = useTranslations("Venues");
  const locale = useLocale();
  const events = [
    t("eventWedding"),
    t("eventBirthday"),
    t("eventCorporate"),
    t("eventConfirmation"),
    t("eventOther"),
  ];
  const [draft, setDraft] = useState("");
  const [copied, setCopied] = useState(false);
  return (
    <form
      className="space-y-4 rounded-2xl bg-white p-6 shadow-sm"
      onChange={() => {
        setDraft("");
        setCopied(false);
      }}
      onSubmit={(e) => {
        e.preventDefault();
        const data = new FormData(e.currentTarget);
        const day = String(data.get("date") ?? "");
        setDraft(
          t("draft", {
            event: String(data.get("event")),
            guests: String(data.get("guests")),
            when: day
              ? t("draftOn", { date: formatDate(day, locale) })
              : t("draftUnknown"),
            name,
            message: String(data.get("message") ?? ""),
          }),
        );
      }}
    >
      <h2 className="text-2xl">{t("askTitle")}</h2>
      <p className="text-sm text-stone-600">{t("askIntro")}</p>
      <label className={labelClass}>
        {t("askEvent")}
        <select name="event" className={fieldClass}>
          {events.map((x) => (
            <option key={x}>{x}</option>
          ))}
        </select>
      </label>
      <label className={labelClass}>
        {t("askDate")}
        <input
          className={fieldClass}
          name="date"
          type="date"
          defaultValue={date}
          min={todayIso()}
        />
      </label>
      <label className={labelClass}>
        {t("askGuests")}
        <input
          required
          name="guests"
          type="number"
          min="1"
          max={capacity}
          placeholder={t("askMax", { capacity })}
          className={fieldClass}
        />
      </label>
      <label className={labelClass}>
        {t("askOther")}
        <textarea name="message" rows={2} className={fieldClass} />
      </label>
      <button className="w-full rounded-lg bg-navy-900 p-3 text-white">
        {t("askSubmit")}
      </button>
      {draft && (
        <div aria-live="polite">
          <p className="mb-3 whitespace-pre-line wrap-anywhere">{draft}</p>
          <button
            type="button"
            className="underline"
            onClick={async () => {
              try {
                await navigator.clipboard.writeText(draft);
                setCopied(true);
              } catch {
                setCopied(false);
              }
            }}
          >
            {copied ? t("copied") : t("copy")}
          </button>
        </div>
      )}
    </form>
  );
}
