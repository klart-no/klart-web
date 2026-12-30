/** Desktop and mobile menus share the same page groups. The first key is the default destination. */
import { pageLabels, type PlannerPage } from "@/lib/plannerPages";
import { useState } from "react";
const groups: { label: string; ids: PlannerPage[]; path: string }[] = [
  {
    label: "Oversikt",
    ids: ["overview"],
    path: "M3 11 12 3l9 8v10h-6v-7H9v7H3Z",
  },
  {
    label: "Sjekkliste",
    ids: ["checklist"],
    path: "M4 6l2 2 3-4 M12 6h9 M4 13l2 2 3-4 M12 13h9 M4 20h5 M12 20h9",
  },
  {
    label: "Gjester",
    ids: ["guests", "design", "invitations"],
    path: "M13 7a4 4 0 1 1-8 0 4 4 0 1 1 8 0 M2 21v-2a7 6 0 0 1 14 0v2 M17 4a4 4 0 0 1 0 7 M18 14q4 1 4 7",
  },
  {
    label: "Budsjett",
    ids: ["budget"],
    path: "M3 6h17v15H3V6l14-3v3 M21 11h-6v5h6Z",
  },
  {
    label: "Leverandører",
    ids: ["suppliers", "findSupplier", "offers"],
    path: "M3 8h18v13H3Z M8 8V4h8v4 M3 12q9 4 18 0 M12 13v3",
  },
  ...(
    ["seating", "catering", "program", "runSheet", "album", "settings"] as const
  ).map((id) => ({
    label: pageLabels[id],
    ids: [id],
    path: "M5 12h14m-6-6 6 6-6 6",
  })),
];
type Props = {
  tab: PlannerPage;
  go: (page: PlannerPage) => void;
  due: number;
  offers: number;
};
const sections: { title: string; pages: PlannerPage[] }[] = [
  { title: "Planlegging", pages: ["overview", "checklist", "budget"] },
  { title: "Gjester", pages: ["guests", "design", "seating", "catering"] },
  { title: "Leverandører", pages: ["suppliers", "findSupplier", "offers"] },
  { title: "Bryllupsdagen", pages: ["program", "runSheet", "album"] },
  { title: "", pages: ["settings"] },
];
const desktopLabels: Partial<Record<PlannerPage, string>> = {
  design: "Invitasjoner",
  invitations: "Invitasjoner",
  program: "Program",
  runSheet: "Privat kjøreplan",
};
function DesktopMenu({ tab, go, due, offers }: Props) {
  const current = tab === "invitations" ? "design" : tab;
  return (
    <div className="hidden lg:block">
      {sections.map(({ title, pages }) => (
        <div
          key={title}
          className="border-stone-100 not-first:mt-2 not-first:border-t not-first:pt-2"
        >
          {title && (
            <p className="px-3 py-1 text-[11px] font-semibold uppercase tracking-[0.14em] text-gold-800">
              {title}
            </p>
          )}
          {pages.map((page) => {
            const count =
              page === "checklist" ? due : page === "offers" ? offers : 0;
            return (
              <button
                key={page}
                type="button"
                aria-current={page === current ? "page" : undefined}
                className="flex w-full items-center justify-between gap-1 rounded-lg px-3 py-1.5 text-left text-sm hover:bg-gold-50 aria-[current=page]:bg-navy-900 aria-[current=page]:text-white"
                onClick={() => go(page)}
              >
                {desktopLabels[page] ?? pageLabels[page]}
                {count > 0 && (
                  <span className="rounded-full bg-gold-100 px-2 text-xs text-navy-900">
                    {count}
                  </span>
                )}
              </button>
            );
          })}
        </div>
      ))}
    </div>
  );
}
export function Navigation({ tab, go, due, offers }: Props) {
  const [open, toggle] = useState(false);
  const primary = groups.slice(0, 5);
  const compact = primary.map((g) => g.ids[0]);
  const button = (group: (typeof groups)[number], small = false) => {
    const { label, ids, path } = group,
      current = ids.includes(tab),
      badge = ids.includes("checklist")
        ? due
        : ids.includes("offers")
          ? offers
          : 0;
    return (
      <button
        key={ids[0]}
        type="button"
        aria-current={current ? "page" : undefined}
        onClick={() => {
          toggle(false);
          go(ids[0]);
        }}
        className={
          "flex items-center rounded-xl font-medium transition " +
          (small
            ? "flex-col justify-center gap-1 px-1 py-2 text-[10px]"
            : "w-full gap-3 px-3 py-3 text-left text-sm ") +
          (current ? " bg-navy-900 text-white" : " hover:bg-gold-50")
        }
      >
        <svg
          aria-hidden="true"
          viewBox="0 0 24 24"
          width="19"
          height="19"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        >
          <path d={path} />
        </svg>
        {small && ids.includes("suppliers")
          ? "Tilbud"
          : small && ids.includes("checklist")
            ? "Oppgaver"
            : label}
        {!small && badge > 0 && (
          <span className="ml-auto rounded-full bg-gold-100 px-2 py-0.5 text-xs text-navy-900">
            {badge}
          </span>
        )}
      </button>
    );
  };
  return (
    <nav
      aria-label="Bryllupsplan"
      className="print:hidden lg:sticky lg:top-6 lg:max-h-[calc(100dvh-3rem)] lg:overflow-auto lg:rounded-3xl lg:bg-white lg:p-3"
    >
      <DesktopMenu {...{ tab, go, due, offers }} />
      <div
        className="fixed inset-x-0 bottom-0 z-40 border-t border-stone-200 bg-white p-2 pb-[max(.5rem,env(safe-area-inset-bottom))] shadow-lg lg:hidden"
        onKeyDown={(e) => {
          if (e.key === "Escape") toggle(false);
        }}
      >
        {open && (
          <>
            <button
              className="fixed inset-0 -z-10 bg-navy-950/25"
              aria-label="Lukk meny"
              onClick={() => toggle(false)}
            />
            <div
              id="more-pages"
              className="max-h-[55vh] overflow-auto rounded-2xl bg-white p-2"
            >
              {groups
                .filter((g) => !compact.includes(g.ids[0]))
                .map((g) => button(g))}
            </div>
          </>
        )}
        <div className="grid grid-cols-6 rounded-xl bg-white">
          {compact.map((page) =>
            button(
              groups.find((g) => g.ids.includes(page))!,
              true,
            ),
          )}
          <button
            className={
              "flex flex-col items-center justify-center gap-1 rounded-xl text-[10px] font-medium " +
              (!compact.some((page) =>
                groups.some((g) => g.ids.includes(page) && g.ids.includes(tab)),
              )
                ? "bg-navy-900 text-white"
                : "")
            }
            aria-expanded={open}
            onClick={() => toggle(!open)}
          >
            <span className="text-lg leading-[19px]" aria-hidden="true">
              {open ? "×" : "•••"}
            </span>
            Mer
          </button>
        </div>
      </div>
    </nav>
  );
}
export function Subnav({ tab, go, offers }: Props) {
  const group = groups.find((g) => g.ids.includes(tab))!;
  return (
    <header className="space-y-4">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <h1 className="text-4xl">
          <span className="lg:hidden">{group.label}</span>
          <span className="hidden lg:inline">
            {desktopLabels[tab] ?? pageLabels[tab]}
          </span>
        </h1>
        <button className="minor lg:hidden" onClick={() => go("overview")}>
          ← Oversikt
        </button>
      </div>
      {group.ids.length > 1 && (
        <div className="flex flex-wrap gap-2 lg:hidden">
          {group.ids
            .filter((i) => i !== "invitations")
            .map((i) => (
              <button
                className="rounded-full border border-stone-200 bg-white px-4 py-2 text-sm font-medium aria-pressed:border-navy-900 aria-pressed:bg-navy-900 aria-pressed:text-white"
                key={i}
                aria-pressed={
                  i === tab || (i === "design" && tab === "invitations")
                }
                onClick={() => go(i)}
              >
                {i === "design" ? "Invitasjoner" : pageLabels[i]}
                {i === "offers" && offers > 0 ? " (" + offers + ")" : ""}
              </button>
            ))}
        </div>
      )}
    </header>
  );
}
