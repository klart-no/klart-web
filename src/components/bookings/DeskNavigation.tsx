const groups = [
  { name: "Min bedrift", items: ["Oversikt", "Min profil"] },
  {
    name: "Oppdrag",
    items: [
      "Forespørsler",
      "Ledige oppdrag",
      "Mine tilbud",
      "Bookinger",
      "Kalender",
      "Meldinger",
    ],
  },
  { name: "Oppfølging", items: ["Anmeldelser", "Statistikk", "Innstillinger"] },
] as const;
export type Section = (typeof groups)[number]["items"][number];
export default function DeskNavigation({
  active,
  page,
  select,
  unread,
}: {
  active: boolean;
  page: Section;
  select: (s: Section) => void;
  unread: number;
}) {
  const title = (s: Section) =>
    s === "Meldinger" && unread ? s + " · " + unread : s;
  return (
    <nav
      aria-label="Min bedrift"
      className="rounded-2xl bg-white p-3 shadow-sm"
    >
      <div className="md:hidden">
        <label>
          Meny {unread > 0 && " · " + unread + " nye samtaler"}
          <select
            value={page}
            onChange={(e) => select(e.target.value as Section)}
          >
            {groups.map((group) => (
              <optgroup key={group.name} label={group.name}>
                {group.items.map((s) => (
                  <option key={s} value={s}>
                    {title(s)}
                  </option>
                ))}
              </optgroup>
            ))}
          </select>
        </label>
      </div>
      <div className="hidden space-y-4 md:block">
        {groups.map((group, index) => {
          const items = (
            <div>
              {group.items.map((s) => (
                <button
                  key={s}
                  aria-current={page === s ? "page" : undefined}
                  onClick={() => select(s)}
                  className={
                    "w-full rounded-xl px-3 py-2.5 text-left text-sm " +
                    (page === s
                      ? "bg-navy-900 font-semibold text-white"
                      : "hover:bg-stone-50")
                  }
                >
                  {title(s)}
                </button>
              ))}
            </div>
          );
          if (index === 2 || (index === 1 && !active))
            return (
              <details
                key={group.name}
                open={group.items.some((item) => item === page) || undefined}
              >
                <summary className="cursor-pointer px-3 py-2 text-sm font-semibold">
                  {index === 2 ? "Mer" : group.name}
                </summary>
                {items}
              </details>
            );
          return <div key={group.name}>{items}</div>;
        })}
      </div>
    </nav>
  );
}
