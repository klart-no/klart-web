import { formatDate } from "@/lib/format";
import type { PlannerPage } from "@/lib/plannerPages";
import { today } from "@/lib/wedding";
import type { weddingProgress } from "./weddingProgress";

type Props = Pick<
  ReturnType<typeof weddingProgress>,
  "dueSoon" | "unseated"
> & {
  deadline?: string | null;
  go: (page: PlannerPage) => void;
};
export default function OverviewAlerts({
  dueSoon,
  deadline,
  unseated,
  go,
}: Props) {
  const day = today();
  const alerts = dueSoon.slice(0, 3).map(({ task }) => ({
    type:
      task.due! < day ? "Forfalt" : task.due === day ? "I dag" : "Denne uken",
    date: formatDate(task.due!),
    title: task.name,
    page: "checklist" as PlannerPage,
  }));
  if (deadline)
    alerts.push({
      type: "Invitasjon",
      date: formatDate(deadline),
      title: deadline < day ? "Svarfristen er ute" : "Svarfrist for gjestene",
      page: "invitations",
    });
  if (unseated)
    alerts.push({
      type: "Bordplan",
      date: "",
      title:
        unseated === 1
          ? "Én gjest mangler plass"
          : unseated + " gjester mangler plass",
      page: "seating",
    });
  return (
    <section>
      <h3 className="mb-3 text-xl">Varsler og frister</h3>
      {!alerts.length && (
        <p className="text-sm text-stone-600">
          Ingen varsler eller frister den neste uken.
        </p>
      )}
      <ul className="space-y-2">
        {alerts.map(({ type, date, title, page }, i) => (
          <li key={i}>
            <button
              onClick={() => go(page)}
              className="w-full rounded-xl border border-stone-200 bg-white p-3 text-left text-sm hover:border-gold-500"
            >
              <span className="flex items-center justify-between gap-2 text-xs font-medium">
                <span
                  className={
                    "rounded-full px-2 py-1 " +
                    (type === "Forfalt"
                      ? "bg-red-50 text-red-800"
                      : page === "checklist"
                        ? "bg-amber-50 text-amber-900"
                        : page === "seating"
                          ? "bg-teal-50 text-teal-900"
                          : "bg-sky-50 text-sky-900")
                  }
                >
                  {type}
                </span>
                <span>{date}</span>
              </span>
              <span className="mt-2 flex justify-between gap-3 wrap-anywhere">
                {title}
                <span aria-hidden="true">→</span>
              </span>
            </button>
          </li>
        ))}
      </ul>
      {dueSoon.length > 3 && (
        <button className="minor mt-3" onClick={() => go("checklist")}>
          Se alle frister i sjekklisten →
        </button>
      )}
    </section>
  );
}
