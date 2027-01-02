"use client";

// «Din bestilling»: det som er valgt, estimert total og skjema for å sende forespørselen.
import { useState } from "react";
import { fieldClass } from "@/components/ui/formStyles";
import { formatNok } from "@/lib/format";
import { rentalTotal } from "@/lib/rentals";
import type { RentalItem } from "@/types/rental";
import { useLocale, useTranslations } from "next-intl";

type Props = {
  items: RentalItem[];
  date: string;
  region: string;
  onRemove: (id: string) => void;
  onSent: () => void;
};

export default function RentalCart({
  items,
  date,
  region,
  onRemove,
  onSent,
}: Props) {
  const t = useTranslations("Rental");
  const locale = useLocale();
  const [status, setStatus] = useState<"idle" | "sending" | "sent">("idle");
  const [error, setError] = useState("");
  const empty = items.length === 0;

  async function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    setStatus("sending");
    setError("");
    const fields = Object.fromEntries(new FormData(e.currentTarget));
    const res = await fetch("/api/leie", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({
        ...fields,
        itemIds: items.map((i) => i.id),
        eventDate: date,
        region,
      }),
    });
    if (res.ok) {
      setStatus("sent");
      onSent();
      return;
    }
    const body = await res.json().catch(() => ({}));
    setError(locale === "nb" && body.error ? body.error : t("error"));
    setStatus("idle");
  }

  if (status === "sent") {
    return (
      <div className="rounded-2xl bg-white p-6 shadow-sm">
        <h2 className="text-xl font-semibold">{t("sentTitle")}</h2>
        <p className="mt-2 text-stone-600">{t("sentText")}</p>
      </div>
    );
  }

  return (
    <form
      onSubmit={onSubmit}
      className="space-y-4 rounded-2xl bg-white p-6 shadow-sm"
    >
      <h2 className="text-xl font-semibold">{t("order")}</h2>

      {empty ? (
        <p className="text-stone-500">
          {t("empty")}
        </p>
      ) : (
        <ul className="space-y-2">
          {items.map((item) => (
            <li
              key={item.id}
              className="flex items-center justify-between gap-2"
            >
              <span>{item.name}</span>
              <span className="flex items-center gap-2 whitespace-nowrap">
                {formatNok(item.price, locale)}
                <button
                  type="button"
                  aria-label={t("removeItem", { name: item.name })}
                  onClick={() => onRemove(item.id)}
                  className="h-8 w-8 rounded-full bg-stone-100 hover:bg-stone-200"
                >
                  ×
                </button>
              </span>
            </li>
          ))}
        </ul>
      )}

      <p className="flex justify-between border-t border-stone-200 pt-3 text-lg font-bold">
        <span>{t("total")}</span>
        <span>{formatNok(rentalTotal(items), locale)}</span>
      </p>

      <select name="delivery" className={fieldClass} aria-label={t("delivery")}>
        <option value="Levering og oppsett på lokalet">{t("deliveryOn")}</option>
        <option value="Jeg henter selv">{t("pickup")}</option>
      </select>
      <input
        name="name"
        required
        placeholder={t("name")}
        className={fieldClass}
      />
      <input
        name="email"
        type="email"
        required
        placeholder={t("email")}
        className={fieldClass}
      />

      {error && <p className="text-sm text-red-600">{error}</p>}
      <button
        disabled={empty || status === "sending"}
        className="w-full rounded-lg bg-navy-900 py-3 font-semibold text-white hover:bg-navy-700 disabled:bg-stone-400"
      >
        {status === "sending"
          ? t("sending")
          : empty
            ? t("pickFirst")
            : t("send", { count: items.length })}
      </button>
      <p className="text-center text-xs text-stone-500">
        {t("free")}
      </p>
    </form>
  );
}
