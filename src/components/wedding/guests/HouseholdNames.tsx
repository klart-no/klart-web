import type { Guest } from "@/lib/wedding";
export default function HouseholdNames({ guest: g }: { guest: Guest }) {
  if (g.seats <= 1) return null;
  const names = g.members?.map((m) => m.name).filter(Boolean) || [];
  return (
    <span className="block w-full text-sm font-normal">
      {names.join(" · ")}
      {names.length < g.seats && (
        <span className="block text-amber-900">
          {g.seats - names.length} uten navn. Fyll inn navn i gjestelisten,
          eller la gjestene gjøre det når de svarer.
        </span>
      )}
    </span>
  );
}
