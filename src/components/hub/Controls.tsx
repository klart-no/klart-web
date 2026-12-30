"use client";
import { issue, explain } from "@/lib/diagnostics";
import { useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import CalendarLink from "./CalendarLink";
import BookingCalendar from "../venue-page/BookingCalendar";
import StepAccount from "@/components/signup/StepAccount";
import { createClient } from "@/lib/supabase/client";
import { minPortfolio } from "@/lib/supplier";
import { submit } from "@/components/signup/submit";
import { regions } from "@/data/regions";
import { formatDate } from "@/lib/format";
import {
  type Listing,
  assets,
  tags,
  packages,
  str,
  fields,
  links,
} from "./model";

export function Login() {
  useEffect(() => {
    const { data } = createClient().auth.onAuthStateChange((event, session) => {
      if (session && event === "SIGNED_IN") location.reload();
    });
    return () => data.subscription.unsubscribe();
  }, []);
  return <StepAccount loginFirst />;
}
export function Logout() {
  const [failure, setFailure] = useState("");
  return (
    <>
      <button
        className="secondary"
        onClick={async () => {
          try {
            const { error } = await createClient().auth.signOut({
              scope: "local",
            });
            if (error) throw error;
            location.reload();
          } catch {
            setFailure(issue("AUTH-004"));
          }
        }}
      >
        Logg ut
      </button>
      {failure && <p role="alert">{failure}</p>}
    </>
  );
}
export function Calendar({ row }: { row: Listing }) {
  const router = useRouter();
  const [error, show] = useState(""),
    [busy, set] = useState(false);
  const [selected, pick] = useState("");
  async function save(date: string, remove = false) {
    set(true);
    try {
      const db = createClient().from("listing_busy_dates");
      const { error } = await (remove
        ? db
            .delete()
            .eq("listing_id", row.id)
            .eq("source", "manual")
            .eq("date", date)
        : db.insert({ listing_id: row.id, date, source: "manual" }));
      if (!error) {
        router.refresh();
        set(false);
        return;
      }
      throw error;
    } catch {
      show(issue("SUP-006", "unavailable"));
      set(false);
    }
  }
  return (
    <details open className="space-y-4">
      <summary className="cursor-pointer text-xl">
        Kalender · {row.listing_busy_dates.length} opptatte datoer
      </summary>
      <p>Opptatte dager filtreres bort i søk og kommende bryllup.</p>
      <div className="max-w-sm">
        <BookingCalendar
          unavailable={row.listing_busy_dates.map((d) => d.date)}
          selected={selected}
          onSelect={pick}
        />
      </div>
      <form
        className="flex flex-wrap items-end gap-3"
        onSubmit={(e) => {
          e.preventDefault();
          void save(String(new FormData(e.currentTarget).get("date")));
        }}
      >
        <label>
          Opptatt dato
          <input
            required
            type="date"
            name="date"
            value={selected}
            onChange={(e) => pick(e.target.value)}
          />
        </label>
        <button className="secondary" disabled={busy}>
          Marker opptatt
        </button>
      </form>
      <CalendarLink listing={row.id} />
      {error && <p role="alert">{error}</p>}
      {row.listing_busy_dates.length > 0 && (
        <ul className="divide-y divide-stone-200 rounded-xl border border-stone-200 bg-white">
          {row.listing_busy_dates
            .toSorted((a, b) => a.date.localeCompare(b.date))
            .map((d) => (
              <li
                key={d.date + d.source}
                className="flex items-center justify-between gap-3 px-4 py-2"
              >
                <span>{formatDate(d.date)}</span>
                {d.source === "manual" ? (
                  <button
                    disabled={busy}
                    className="rounded-lg border border-gold-500 px-3 py-1 text-sm"
                    onClick={() => save(d.date, true)}
                  >
                    Fjern
                  </button>
                ) : (
                  <span className="rounded-full bg-stone-100 px-3 py-1 text-sm text-stone-700">
                    {d.source === "booking"
                      ? "Bekreftet testbooking"
                      : "Fra kalenderen din"}
                  </span>
                )}
              </li>
            ))}
        </ul>
      )}
    </details>
  );
}
export function Editor({ row: r }: { row: Listing }) {
  const [message, show] = useState(""),
    [busy, set] = useState(false);
  const d = r.details,
    dj = r.kind === "dj",
    packs = packages(d.packages),
    files = assets(r);
  return (
    <form
      className="space-y-4"
      onSubmit={async (e) => {
        e.preventDefault();
        const form = e.currentTarget,
          data = new FormData(form);
        if (
          !String(data.get("name")).trim() ||
          Number(data.get("priceMin")) > Number(data.get("priceMax"))
        ) {
          show("Sjekk navn og prisintervall.");
          return;
        }
        set(true);
        show("Lagrer …");
        try {
          await submit(
            form,
            r.kind,
            r.owner_user_id,
            r.id,
            show,
            files.filter((f) => data.getAll("keep").includes(f.path)),
            r.updated_at,
          );
          location.reload();
        } catch (e) {
          show(explain(e, "SUP-001"));
          set(false);
        }
      }}
    >
      <h3 className="text-2xl">Rediger profil</h3>
      <div className="grid gap-4 sm:grid-cols-2">
        <label>
          Navn
          <input required name="name" defaultValue={r.name} />
        </label>
        <label>
          Region
          <select name="region" defaultValue={r.region}>
            {regions.map((region) => (
              <option key={region}>{region}</option>
            ))}
          </select>
        </label>
        <label>
          {dj ? "Sjangre" : r.kind === "rental" ? "Utstyr" : "Stiler"} (bruk
          komma)
          <input
            name="tags"
            defaultValue={tags(dj ? d.genres : d.styles).join(", ")}
          />
        </label>
        {r.kind === "photographer" && (
          <label>
            Tjeneste
            <select name="service" defaultValue={str(d.service)}>
              <option value="foto">Foto</option>
              <option value="video">Video</option>
              <option value="begge">Foto og video</option>
            </select>
          </label>
        )}
        {Object.entries({ ...fields, ...links })
          .filter(([k]) =>
            r.kind === "rental"
              ? ["travel", "website", "instagram"].includes(k)
              : dj
                ? ["travel", "videoLink"].includes(k)
                : k !== "videoLink",
          )
          .map(([k, t]) => (
            <label key={k}>
              {t}
              <input name={k} defaultValue={str(d[k])} />
            </label>
          ))}
      </div>
      <label>
        Om bedriften
        <textarea name="about" rows={4} defaultValue={r.about} />
      </label>
      {dj ? (
        <>
          <div className="grid grid-cols-2 gap-3">
            <label>
              Fra kr
              <input
                required
                name="priceMin"
                type="number"
                min="0"
                defaultValue={r.price_min}
              />
            </label>
            <label>
              Til kr
              <input
                required
                name="priceMax"
                type="number"
                min="0"
                defaultValue={r.price_max}
              />
            </label>
          </div>
          <label>
            Inkludert (bruk komma)
            <input name="included" defaultValue={tags(d.included).join(", ")} />
          </label>
        </>
      ) : (
        Array.from({ length: 5 }, (_, i) => (
          <div key={i} className="grid gap-3 sm:grid-cols-3">
            <label>
              Pakke {i + 1}
              <input
                name={"package-" + i + "-name"}
                defaultValue={packs[i]?.name}
              />
            </label>
            <label>
              Inkludert
              <input
                name={"package-" + i + "-includes"}
                defaultValue={packs[i]?.includes}
              />
            </label>
            <label>
              Pris i kr
              <input
                type="number"
                min="0"
                name={"package-" + i + "-price"}
                defaultValue={packs[i]?.price}
              />
            </label>
          </div>
        ))
      )}
      <h3 className="text-xl">Portefølje</h3>
      {!!files.length && (
        <>
          <p>Behold avkryssede filer i rekkefølgen fra forhåndsvisningen.</p>
          <div className="grid grid-cols-3 gap-2">
            {files.map((f, i) => (
              <label key={i} className="choice">
                <input
                  name="keep"
                  type="checkbox"
                  defaultChecked
                  value={f.path}
                />
                {f.group === "video"
                  ? "Film"
                  : f.group === "profile"
                    ? "Profil"
                    : "Bilde"}{" "}
                {i + 1}
              </label>
            ))}
          </div>
        </>
      )}
      <label>
        Nytt profilbilde (fjern avkrysning på det gamle først)
        <input type="file" accept="image/*" />
      </label>
      <label>
        Flere bilder{" "}
        {r.kind !== "photographer"
          ? "(maks 10 totalt)"
          : "(" + minPortfolio + "–150 totalt)"}
        <input type="file" accept="image/*" multiple />
      </label>
      <label>
        Flere videoer
        <input type="file" accept="video/*" multiple />
      </label>
      <label className="choice">
        <input required type="checkbox" name="consent" />
        Jeg har rett til å dele filene og godtar at profilen og kontoens
        e-postadresse publiseres etter godkjenning.
      </label>
      <button className="secondary" disabled={busy}>
        Send til godkjenning
      </button>
      <p role="status">{message}</p>
    </form>
  );
}
