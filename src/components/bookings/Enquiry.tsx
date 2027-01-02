"use client";
import { useState } from "react";
import { saveBooking } from "./actions";
import BookingCalendar from "@/components/venue-page/BookingCalendar";
import { inboxUrl } from "./model";
import { todayIso } from "@/lib/dates";
import { formatDate } from "@/lib/format";
import { useLocale, useTranslations } from "next-intl";

type Props = {
  listing?: string;
  bid?: string;
  date?: string;
  blocked?: string[];
  suggestion?: string;
};
export default function Enquiry({
  listing,
  bid,
  date,
  blocked = [],
  suggestion,
}: Props) {
  const t = useTranslations("Suppliers");
  const locale = useLocale();
  const [day, setDay] = useState(date || ""),
    [notice, report] = useState(""),
    [busy, set] = useState(false),
    [sent, finish] = useState(false);
  if (sent)
    return (
      <p role="status">
        {t("enquirySent")}{" "}
        <a
          href={inboxUrl}
          className="underline"
          onClick={() => {
            if (bid) window.location.reload();
          }}
        >
          {t("openInbox")}
        </a>
      </p>
    );
  return (
    <div className="planner space-y-4 rounded-2xl border border-stone-200 bg-white p-5">
      {!bid && (
        <>
          <h2 className="text-2xl">{t("checkDate")}</h2>
          <BookingCalendar
            unavailable={blocked}
            selected={day}
            onSelect={setDay}
          />
          <p className="text-sm" role="status">
            {day
              ? formatDate(day, locale) +
                " · " +
                (blocked.includes(day)
                  ? t("busy")
                  : day < todayIso()
                    ? t("pickFuture")
                    : t("confirmAvail"))
              : t("pickDate")}
          </p>
        </>
      )}
      <details>
        <summary
          className={
            bid
              ? "cursor-pointer font-semibold"
              : "primary cursor-pointer list-none text-center"
          }
        >
          {bid ? t("finalOffer") : t("sendRequest")}
        </summary>
        <form
          className="mt-4 grid gap-4"
          onSubmit={async (e) => {
            e.preventDefault();
            const brief = String(
              new FormData(e.currentTarget).get("brief"),
            ).trim();
            const form = e.currentTarget;
            set(true);
            report("");
            try {
              const error = await saveBooking({ listing, bid, day, brief });
              if (error) report(error);
              else {
                delete form.dataset.draft;
                finish(true);
              }
            } catch {
              report(t("network"));
            } finally {
              set(false);
            }
          }}
        >
          <p>{t("testNote")}</p>
          {bid && (
            <p>{day ? formatDate(day, locale) : t("pickDate")}</p>
          )}
          <label>
            {t("brief")}
            <textarea
              required
              minLength={3}
              maxLength={1500}
              name="brief"
              rows={4}
              defaultValue={suggestion}
            />
          </label>
          {notice && (
            <p role="alert">
              {notice}{" "}
              <a className="underline" href={inboxUrl}>
                {t("myWedding")}
              </a>
            </p>
          )}
          <button
            className="primary"
            disabled={
              !day ||
              blocked.includes(day) ||
              (!bid && day < todayIso()) ||
              busy
            }
          >
            {busy ? t("sending") : t("sendTest")}
          </button>
        </form>
      </details>
    </div>
  );
}
