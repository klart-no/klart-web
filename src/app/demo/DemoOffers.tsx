"use client";
import Image from "next/image";
import { useEffect, useState } from "react";
import { formatDate, formatNok } from "@/lib/format";
import { today } from "@/lib/wedding";
import { supplierTypes, type Kind } from "@/lib/supplier";
import type { Supplier } from "./catalog";
import {
  change,
  reserved,
  resolveOffer,
  sameOffer,
  validDay,
  type Offer,
} from "./offers";

const key = "nordic.demo.offers.v1";
function read(): Offer[] {
  const rows = JSON.parse(localStorage.getItem(key) ?? "[]");
  if (!Array.isArray(rows)) throw Error();
  return rows.filter((r) => resolveOffer(r));
}
function directory(kind: Kind, day: string) {
  return "/demo?kind=" + kind + "&date=" + day;
}
export default function DemoOffers({
  profile,
  back,
  day,
  kind,
}: {
  profile?: Supplier;
  back: string;
  day: string;
  kind: Kind;
}) {
  const [rows, set] = useState<Offer[]>([]);
  const [ready, loaded] = useState(false);
  const [error, fail] = useState(false);

  const [pending, review] = useState<Offer>();
  useEffect(() => {
    function sync() {
      try {
        const list = read();
        set(list);
        loaded(true);
        fail(false);
      } catch {
        fail(true);
      }
    }
    sync();
    window.addEventListener("storage", sync);
    return () => window.removeEventListener("storage", sync);
  }, []);
  function update(action: Parameters<typeof change>[1], offer: Offer) {
    try {
      const next = change(read(), action, offer, today());
      localStorage.setItem(key, JSON.stringify(next));
      set(next);
      review(undefined);
      if (action === "add")
        window.location.assign(directory(kind, offer.day) + "&offers=1");
    } catch {
      fail(true);
    }
  }
  if (error)
    return (
      <p role="alert">
        Kunne ikke lese eller lagre demoen. Sjekk at nettleseren tillater lokal
        lagring.
      </p>
    );
  if (!ready) return <p>Henter demo …</p>;
  if (profile)
    return (
      <DemoProfile
        profile={profile}
        back={back}
        day={day}
        rows={rows}
        add={(o) => update("add", o)}
      />
    );
  const days = [...new Set(rows.map((r) => r.day))].sort();
  return (
    <div className="space-y-7">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h1 className="text-4xl">Tilbud og bookinger</h1>
        {rows.length > 0 && (
          <button
            className="text-sm underline"
            onClick={() => {
              if (
                confirm(
                  "Fjern alle prøvetilbud og testbookinger fra denne nettleseren?",
                )
              ) {
                try {
                  localStorage.removeItem(key);
                  set([]);
                  review(undefined);
                } catch {
                  fail(true);
                }
              }
            }}
          >
            Nullstill demo
          </button>
        )}
      </div>
      {!rows.length && (
        <p>
          Velg en leverandør og hent et prøvetilbud for å komme i gang.{" "}
          <a href={back} className="underline">
            Finn leverandører →
          </a>
        </p>
      )}
      {days.map((d) => {
        const list = rows.filter((r) => r.day === d);
        const total = list.reduce(
          (sum, r) => sum + (r.booked ? resolveOffer(r)!.pack.price : 0),
          0,
        );
        return (
          <section key={d} className="space-y-5">
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-navy-900 px-6 py-4 text-white">
              <h2 className="text-2xl">{formatDate(d)}</h2>
              <strong>Booket i demo · {formatNok(total)}</strong>
            </div>
            {(Object.keys(supplierTypes) as Kind[]).map((k) => {
              const offers = list.filter(
                (r) => resolveOffer(r)!.supplier.kind === k,
              );
              return (
                <div key={k} className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-3">
                    <h3 className="text-2xl">{supplierTypes[k].label}</h3>
                    <a className="underline" href={directory(k, d)}>
                      {offers.length ? "Hent flere tilbud" : "Finn leverandør"}{" "}
                      →
                    </a>
                  </div>
                  {offers.length > 0 && (
                    <div className="grid gap-4 md:grid-cols-2 xl:grid-cols-3">
                      {offers.map((r) => (
                        <OfferCard
                          key={r.slug + r.index}
                          r={r}
                          rows={rows}
                          pending={!!pending && sameOffer(pending, r)}
                          review={review}
                          update={update}
                        />
                      ))}
                    </div>
                  )}
                </div>
              );
            })}
          </section>
        );
      })}
    </div>
  );
}

function OfferCard({
  r,
  rows,
  pending,
  review,
  update,
}: {
  r: Offer;
  rows: Offer[];
  pending: boolean;
  review: (offer?: Offer) => void;
  update: (action: Parameters<typeof change>[1], offer: Offer) => void;
}) {
  const d = r.day;
  const { supplier, pack } = resolveOffer(r)!;
  return (
    <article
      className={
        "flex flex-col gap-3 overflow-hidden rounded-2xl border bg-white pb-5 " +
        (r.booked ? "border-emerald-700" : "border-stone-200")
      }
    >
      <Image
        src={"/home/" + supplier.image + ".webp"}
        alt=""
        width={640}
        height={300}
        unoptimized
        className="h-32 w-full object-cover"
      />
      <div className="flex flex-1 flex-col gap-3 px-5">
        <a
          className="text-sm text-gold-700 underline"
          href={directory(supplier.kind, d) + "&profile=" + r.slug}
        >
          {supplier.name} →
        </a>
        <h4 className="flex flex-wrap justify-between gap-2 text-xl">
          {pack.name}
          <strong>{formatNok(pack.price)}</strong>
        </h4>
        <p className="mb-auto text-sm">{pack.includes}</p>
        {r.booked ? (
          <>
            <strong className="text-emerald-800" role="status">
              ✓ Testbooking bekreftet
            </strong>
            <button
              className="underline"
              onClick={() => {
                if (confirm("Avbestill denne testbookingen?"))
                  update("cancel", r);
              }}
            >
              Avbestill i demo
            </button>
          </>
        ) : (
          <>
            {reserved(rows, r) ? (
              <p className="text-sm">
                En annen pakke er booket for denne tjenesten.
              </p>
            ) : d < today() ? (
              <p>Datoen er passert.</p>
            ) : pending ? (
              <div className="space-y-3 rounded-xl bg-gold-50 p-4">
                <p>
                  Bekreft {supplier.name} den {formatDate(d)} for{" "}
                  {formatNok(pack.price)}. Kun en test.
                </p>
                <button
                  className="primary w-full"
                  onClick={() => update("book", r)}
                >
                  Bekreft testbooking
                </button>
                <button className="underline" onClick={() => review(undefined)}>
                  Angre
                </button>
              </div>
            ) : (
              <button className="primary" onClick={() => review(r)}>
                Velg tilbud
              </button>
            )}
            <button
              className="text-sm underline"
              onClick={() => update("remove", r)}
            >
              Fjern tilbud
            </button>
          </>
        )}
      </div>
    </article>
  );
}

function DemoProfile({
  profile,
  back,
  day,
  rows,
  add,
}: {
  profile: Supplier;
  back: string;
  day: string;
  rows: Offer[];
  add: (offer: Offer) => void;
}) {
  const [date, select] = useState(day);
  const [index, pick] = useState(0);
  const kind = profile.kind;
  const offer = { day: date, slug: profile.slug, index, booked: false };
  const exists = rows.some((r) => sameOffer(r, offer));
  const taken = reserved(rows, offer);
  return (
    <>
      <a className="inline-block underline" href={back}>
        ← Tilbake til søkeresultater
      </a>
      <div className="grid items-start gap-6 lg:grid-cols-[1.25fr_1fr]">
        <section className="overflow-hidden rounded-3xl bg-white shadow-sm">
          <Image
            src={"/home/" + profile.image + ".webp"}
            alt=""
            width={960}
            height={540}
            unoptimized
            className="aspect-video w-full object-cover"
          />
          <div className="space-y-3 p-6">
            <p className="text-sm text-gold-700">
              {supplierTypes[kind].label} · {profile.region} · Hele Norge
            </p>
            <h1 className="text-4xl">{profile.name}</h1>
            <p>
              {profile.tags.join(" · ")}
              {profile.deliveryTime &&
                " · Levering innen " + profile.deliveryTime}
            </p>
            <p>{profile.about}</p>
          </div>
        </section>
        <form
          className="planner space-y-5 rounded-3xl bg-white p-6 shadow-sm"
          onSubmit={(e) => {
            e.preventDefault();
            if (!taken && validDay(date) && date >= today()) add(offer);
          }}
        >
          <h2 className="text-3xl">Velg pakke</h2>
          <label>
            Dato for feiringen
            <input
              required
              type="date"
              min={today()}
              value={date}
              onChange={(e) => select(e.target.value)}
            />
          </label>
          {profile.packages.map((p, i) => (
            <label
              key={p.name}
              className={
                "choice cursor-pointer rounded-2xl border p-4 " +
                (i === index
                  ? "border-gold-500 bg-gold-50"
                  : "border-stone-200")
              }
            >
              <input
                type="radio"
                name="package"
                checked={i === index}
                onChange={() => pick(i)}
              />
              <span className="flex-1">
                <strong className="flex flex-wrap justify-between gap-2">
                  <span>{p.name}</span>
                  {formatNok(p.price)}
                </strong>
                <span className="mt-1 block text-sm">{p.includes}</span>
              </span>
            </label>
          ))}
          <p className="text-sm text-stone-600">
            Prisen inkluderer reise og avgifter. Du får et automatisk
            prøvetilbud.
          </p>
          {taken || exists ? (
            <a className="underline" href={directory(kind, date) + "&offers=1"}>
              {taken
                ? "Du har en testbooking denne datoen. Se booking →"
                : "Tilbud hentet. Se tilbud →"}
            </a>
          ) : (
            <button className="primary w-full">Hent prøvetilbud →</button>
          )}
        </form>
      </div>
    </>
  );
}
