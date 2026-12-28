/** Show the overview, recommended next actions and recent guest activity without owning plan state. */
import { totalsFor } from "@/lib/budget";

import { formatDate, formatNok } from "@/lib/format";
import { type PlannerPage } from "@/lib/plannerPages";
import { today, type Guest, type Wedding } from "@/lib/wedding";
import Link from "next/link";
import type { weddingProgress } from "./weddingProgress";
export default function Dashboard({
  w,
  guests,
  offers,
  canPublish,
  go,
  resetGuests,
  summaryData,
}: {
  w: Wedding;
  guests: Guest[];
  offers: number;
  canPublish: boolean;
  go: (page: PlannerPage, follow?: boolean) => void;
  resetGuests: () => void;
  summaryData: ReturnType<typeof weddingProgress>;
}) {
  const {
    invited,
    yes,
    pending,
    forecast,
    days,
    entries,
    complete,
    progress,
    dueSoon,
    unseated,
    missing,
    relevant,
    booked,
  } = summaryData;
  const activity = guests
    .flatMap((g) => [
      g.replied_at && {
        time: g.replied_at,
        text:
          g.guest_name +
          " · " +
          (g.attending
            ? g.attending +
              " kommer" +
              (g.attending < g.seats
                ? " · " + (g.seats - g.attending) + " kommer ikke"
                : "")
            : "Kommer ikke"),
      },
      g.reminded_at && {
        time: g.reminded_at,
        text: "Påminnelse · " + g.guest_name,
      },
      g.sent_at && { time: g.sent_at, text: "Invitasjon · " + g.guest_name },
    ])
    .filter((e): e is { time: string; text: string } => !!e)
    .sort((a, b) => b.time.localeCompare(a.time))
    .slice(0, 4);
  const unsent = guests.filter(
    (g) => g.attending === null && !g.sent_at,
  ).length;
  const waiting = guests.filter(
    (g) => g.attending === null && g.sent_at && !g.reminded_at,
  ).length;
  const summary = totalsFor(w.costs, forecast);
  const designed = !!Object.keys(w.invitation || {}).length;
  const actions: [string, PlannerPage, boolean?][] = [];
  if (!w.event_date) actions.push(["Velg bryllupsdato", "settings"]);
  if (!guests.length)
    actions.push(["Legg til gjester eller importer Excel", "guests"]);
  if (offers && canPublish)
    actions.push(["Se mottatte tilbud (" + offers + ")", "offers"]);
  if (!w.budget) actions.push(["Sett totalbudsjett", "budget"]);
  if (waiting && w.event_date)
    actions.push(["Følg opp " + waiting + " husstander", "invitations", true]);
  if (unsent && w.event_date)
    actions.push(
      designed
        ? ["Velg mottakere til invitasjonen", "invitations"]
        : ["Utform invitasjonen", "design"],
    );
  if (missing.length)
    actions.push(["Fyll inn manglende avtalepriser", "suppliers"]);
  if (unseated)
    actions.push(["Finn plass til " + unseated + " gjester", "seating"]);
  if (
    !w.venue &&
    !booked.some((r) => r.kind === "venue") &&
    !w.skipped_suppliers?.includes("venue")
  )
    actions.push(["Finn lokale", "findSupplier"]);
  if (
    guests.some(
      (g) => g.attending && g.members?.some((m) => m.allergy || m.diet),
    )
  )
    actions.push(["Gå gjennom matbehov", "catering"]);
  if (summary.possible > 0)
    actions.push([
      "Undersøk mulig besparelse på " + formatNok(summary.possible),
      "budget",
    ]);
  if (w.event_date && !w.program?.length)
    actions.push(["Lag program for gjestene", "program"]);
  if (complete < entries.length)
    actions.push(["Fortsett med sjekklisten", "checklist"]);
  if (!actions.length) actions.push(["Se planen for bryllupsdagen", "program"]);
  const cards: [string, string, string, PlannerPage][] = [
    [
      "Gjester",
      yes + " av " + invited,
      "kommer · " + pending + " venter",
      "guests",
    ],
    [
      "Budsjett",
      missing.length && !summary.total
        ? "Pris mangler"
        : w.costs.length
          ? formatNok(summary.total)
          : "Ingen kostnader",
      missing.length
        ? "Mangler avtalepris i " + missing.length + " kategorier"
        : w.budget
          ? "av " + formatNok(w.budget)
          : "Ramme ikke satt",
      "budget",
    ],
    [
      "Leverandører",
      booked.length + " av " + relevant.length,
      "kategorier bestilt",
      "suppliers",
    ],
    [
      "Sjekkliste",
      complete + " av " + entries.length,
      "oppgaver fullført",
      "checklist",
    ],
  ];
  return (
    <>
      <header className="wedding-photo rounded-3xl p-7 text-white sm:p-12">
        <p className="eyebrow">
          {!w.event_date
            ? "Vår bryllupsplan"
            : days > 0
              ? days + " dager igjen"
              : days === 0
                ? "I dag er dagen!"
                : "Bryllupsdagen"}
        </p>
        <h1 className="my-4 break-words text-4xl sm:text-6xl">{w.couple}</h1>
        <p>
          {formatDate(w.event_date)}
          {w.venue && " · " + w.venue}
        </p>
        <div className="mt-6 max-w-md">
          <div className="mb-2 flex justify-between text-sm">
            <span>
              {complete} av {entries.length} oppgaver
            </span>
            <b>{progress} %</b>
          </div>
          <div className="h-2 overflow-hidden rounded-full bg-white/25">
            <div
              className="h-full rounded-full bg-gold-200"
              style={{ width: progress + "%" }}
            />
          </div>
        </div>
      </header>
      <div className="grid grid-cols-2 gap-3 xl:grid-cols-4">
        {cards.map(([title, value, note, index]) => (
          <button
            className="rounded-2xl border border-stone-200 bg-white p-4 text-left hover:border-gold-500"
            key={title}
            onClick={() => {
              if (index === "guests") resetGuests();
              go(index);
            }}
          >
            <span className="flex justify-between text-sm">
              {title}
              <span aria-hidden="true">↗</span>
            </span>
            <strong className="my-2 block font-serif text-2xl font-normal">
              {value}
            </strong>
            <span className="text-xs text-stone-600">{note}</span>
          </button>
        ))}
      </div>
      <section className="panel space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <h2 className="text-3xl">Neste steg</h2>
        </div>
        <div className="grid gap-3 md:grid-cols-3">
          {actions.slice(0, 3).map(([name, i, follow], n) => (
            <button
              key={name}
              className={
                "flex items-center justify-between gap-2 rounded-xl p-4 text-left font-medium " +
                (n ? "bg-gold-50" : "bg-navy-900 text-white")
              }
              onClick={() => go(i, follow)}
            >
              {name}
              <span>→</span>
            </button>
          ))}
        </div>
        <div className="grid gap-5 border-t border-stone-100 pt-5 sm:grid-cols-2">
          <div>
            <h3 className="mb-3 text-xl">Varsler og frister</h3>
            <button
              className="block text-left text-sm text-gold-800"
              onClick={() => go("checklist")}
            >
              {dueSoon.length} oppgaver forfalt eller med frist innen en uke →
            </button>
            {dueSoon.slice(0, 3).map(({ task, index }) => (
              <p className="mt-2 text-sm" key={index}>
                {task.name} ·{" "}
                <span
                  className={
                    task.due! < today() ? "text-red-800" : "text-stone-600"
                  }
                >
                  {formatDate(task.due!)}
                </span>
              </p>
            ))}
            {w.deadline && (
              <p className="mt-3 text-sm">
                Svarfrist · {formatDate(w.deadline)}
              </p>
            )}
            {!!unseated && (
              <p className="mt-2 text-sm">
                {unseated} gjester trenger plass. Kontroller endrede svar før
                servering.
              </p>
            )}
          </div>
          <div>
            <h3 className="mb-3 text-xl">Siste aktivitet</h3>
            {activity.length ? (
              activity.map((a, i) => (
                <p key={i} className="mb-2 text-sm">
                  {a.text}{" "}
                  <span className="text-stone-500">
                    · {formatDate(a.time.slice(0, 10))}
                  </span>
                </p>
              ))
            ) : (
              <p className="text-sm text-stone-600">
                Her ser dere de siste invitasjonene, påminnelsene og svarene.
              </p>
            )}
          </div>
        </div>
        <div className="flex flex-wrap gap-5 border-t border-stone-100 pt-4 text-sm">
          <Link className="minor" href="/favoritter">
            Lagrede lokaler →
          </Link>
          <button className="minor" onClick={() => go("settings")}>
            Endre bryllup eller del med partner →
          </button>
        </div>
      </section>
    </>
  );
}
