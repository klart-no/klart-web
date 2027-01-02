"use client";

// Shared date picker for venue visits, enquiries and supplier availability.
import { useState } from "react";
import { weekdays, monthGrid, monthLabel, todayIso } from "@/lib/dates";
import { useLocale, useTranslations } from "next-intl";

type Props = {
  unavailable: string[];
  selected: string | null;
  onSelect: (date: string) => void;
};

export default function BookingCalendar({
  unavailable,
  selected,
  onSelect,
}: Props) {
  const t = useTranslations("Venues");
  const locale = useLocale();
  const now = new Date();
  const initial =
    selected && /^\d{4}-\d{2}-\d{2}$/.test(selected) && selected >= todayIso()
      ? new Date(selected + "T12:00:00")
      : now;
  const [view, setView] = useState({
    year: initial.getFullYear(),
    month: initial.getMonth(),
  });
  const today = todayIso();

  function shift(delta: number) {
    const d = new Date(view.year, view.month + delta, 1);
    setView({ year: d.getFullYear(), month: d.getMonth() });
  }

  const isCurrentMonth =
    view.year === now.getFullYear() && view.month === now.getMonth();

  return (
    <div>
      <div className="mb-2 flex items-center justify-between">
        <button
          type="button"
          onClick={() => shift(-1)}
          disabled={isCurrentMonth}
          aria-label={t("prevMonth")}
          className="px-2 text-lg disabled:opacity-30"
        >
          ‹
        </button>
        <span className="font-medium capitalize">
          {monthLabel(view.year, view.month, locale)}
        </span>
        <button
          type="button"
          onClick={() => shift(1)}
          aria-label={t("nextMonth")}
          className="px-2 text-lg"
        >
          ›
        </button>
      </div>

      <div className="grid grid-cols-7 gap-1 text-center text-xs text-stone-500">
        {weekdays(locale).map((d) => (
          <span key={d}>{d}</span>
        ))}
      </div>

      <div className="mt-1 grid grid-cols-7 gap-1">
        {monthGrid(view.year, view.month).map((iso, i) =>
          iso ? (
            <DayButton
              key={iso}
              iso={iso}
              disabled={iso < today || unavailable.includes(iso)}
              booked={unavailable.includes(iso)}
              selected={iso === selected}
              onSelect={onSelect}
              bookedLabel={t("booked")}
            />
          ) : (
            <span key={`blank-${i}`} />
          ),
        )}
      </div>

      <p className="mt-2 text-xs text-stone-500">
        {t.rich("legend", {
          strike: (chunks) => <span className="line-through">{chunks}</span>,
        })}
      </p>
    </div>
  );
}

function DayButton({
  iso,
  disabled,
  booked,
  selected,
  onSelect,
  bookedLabel,
}: {
  bookedLabel: string;
  iso: string;
  disabled: boolean;
  booked: boolean;
  selected: boolean;
  onSelect: (d: string) => void;
}) {
  const base = "aspect-square rounded-lg text-sm";
  const style = selected
    ? "bg-navy-900 font-semibold text-white"
    : disabled
      ? `text-stone-300 ${booked ? "line-through" : ""}`
      : "hover:bg-gold-100";

  return (
    <button
      type="button"
      aria-label={iso + (booked ? bookedLabel : "")}
      aria-pressed={selected}
      disabled={disabled}
      onClick={() => onSelect(iso)}
      className={`${base} ${style}`}
    >
      {Number(iso.slice(8))}
    </button>
  );
}
