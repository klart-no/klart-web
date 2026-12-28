"use client";
import { DisplayError, explain, responseIssue } from "@/lib/diagnostics";
import { useEffect, useState } from "react";
import { demoKey, meals, serviceMap, type Plan } from "@/lib/wedding";
import { Report, type Menu } from "@/components/wedding/Kitchen";
export default function Catering() {
  const [menu, show] = useState<Menu | null>(null),
    [message, tell] = useState("Henter serveringsliste …"),
    [version, refresh] = useState(0);
  useEffect(() => {
    let stopped = false,
      serial = 0;
    async function load() {
      const id = ++serial;
      try {
        const token = location.hash.slice(1);
        let data: Menu;
        if (token.startsWith("demo-")) {
          const { wedding: w, guests }: Plan = JSON.parse(
            localStorage.getItem(demoKey) || "null",
          );
          if (
            !w.kitchen_token ||
            token.slice(5) !== w.kitchen_token ||
            !w.kitchen_until
          )
            throw Error();
          data = {
            until: w.kitchen_until,
            date: w.event_date,
            total: guests.reduce((n, g) => n + (g.attending || 0), 0),
            map: serviceMap(w.seating),
            food: meals(guests, w.seating),
          };
        } else {
          const r = await fetch("/api/catering", {
            method: "POST",
            headers: { "Content-Type": "application/json" },
            body: JSON.stringify({ token }),
            cache: "no-store",
            signal: AbortSignal.timeout(12000),
          });
          if (!r.ok)
            throw new DisplayError(
              responseIssue(
                r,
                "FOOD-001",
                r.status === 404
                  ? "Lenken er utløpt eller deaktivert. Be brudeparet om en ny lenke."
                  : undefined,
              ),
            );
          data = await r.json();
        }
        if (Date.parse(data.until) <= Date.now()) throw Error();
        if (!stopped && id === serial) {
          show(data);
          tell("Oppdatert " + new Date().toLocaleTimeString("nb-NO"));
        }
      } catch (error) {
        if (!stopped && id === serial) {
          show(null);
          tell(explain(error, "FOOD-001"));
        }
      }
    }
    void load();
    const timer = setInterval(load, 30000);
    function reset() {
      show(null);
      void load();
    }
    window.addEventListener("hashchange", reset);
    window.addEventListener("focus", reset);
    window.addEventListener("storage", reset);
    return () => {
      stopped = true;
      clearInterval(timer);
      window.removeEventListener("hashchange", reset);
      window.removeEventListener("focus", reset);
      window.removeEventListener("storage", reset);
    };
  }, [version]);
  return (
    <section className="planner mx-auto max-w-2xl space-y-4">
      <h1 className="text-4xl">Serveringsliste</h1>
      {menu && <Report menu={menu} />}
      <p role="status">{message}</p>
      <button className="minor" onClick={() => refresh(version + 1)}>
        Oppdater liste
      </button>
    </section>
  );
}
