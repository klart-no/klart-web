/** Coordinate photo upload and moderation. The API issues short-lived URLs for private media. */
"use client";
import {
  DisplayError,
  explain,
  issue,
  responseIssue,
  type Code,
} from "@/lib/diagnostics";
import { useEffect, useRef, useState, useCallback } from "react";
import { QRCodeCanvas } from "qrcode.react";
import { albumOpen } from "@/lib/guestAccess";
import { formatDate } from "@/lib/format";
import { today, demoKey, type Plan, type Wedding } from "@/lib/wedding";
type Photo = { name: string; pending: boolean; url: string };
type Gallery = { couple: string; photos: Photo[] };
type Action = "list" | "prepare" | "upload" | "approve" | "delete";
async function compress(file: File, demo: boolean) {
  if (
    !["image/jpeg", "image/png", "image/webp"].includes(file.type) ||
    file.size > 22000000
  )
    throw new DisplayError("Velg JPG, PNG eller WebP på opptil 22 MB.");
  const bitmap = await createImageBitmap(file).catch(() => {
    throw new DisplayError("Kunne ikke lese bildet.");
  });
  const ratio = Math.min(
    1,
    (demo ? 750 : 2200) / Math.max(bitmap.width, bitmap.height),
  );
  const canvas = document.createElement("canvas");
  canvas.width = Math.round(bitmap.width * ratio);
  canvas.height = Math.round(bitmap.height * ratio);
  const ctx = canvas.getContext("2d")!;
  ctx.fillStyle = "white";
  ctx.fillRect(0, 0, canvas.width, canvas.height);
  ctx.drawImage(bitmap, 0, 0, canvas.width, canvas.height);
  bitmap.close();
  return new Promise<Blob>((resolve, reject) =>
    canvas.toBlob(
      (b) =>
        b && b.size < 3900000
          ? resolve(b)
          : reject(new DisplayError("Bildet ble for stort.")),
      "image/jpeg",
      demo ? 0.68 : 0.85,
    ),
  );
}
async function request(
  token: string,
  owner: boolean,
  action: Action,
  photo?: Photo,
  file?: Blob,
): Promise<Gallery> {
  if (token.startsWith("demo-")) {
    const plan: Plan = JSON.parse(localStorage.getItem(demoKey) || "null");
    if (!plan || plan.wedding.album_token !== token.slice(5))
      throw new DisplayError(
        "Demokoden virker kun i nettleseren der den ble laget.",
      );
    if (!owner && !albumOpen(plan.wedding))
      throw new DisplayError("Albumlenken er ikke lenger gyldig.");
    const key = "nordic-album-demo";
    let photos: Photo[] = JSON.parse(localStorage.getItem(key) || "[]");
    if (action === "upload" && file) {
      const url = await new Promise<string>((resolve, reject) => {
        const reader = new FileReader();
        reader.onload = () => resolve(String(reader.result));
        reader.onerror = reject;
        reader.readAsDataURL(file);
      });
      photos.unshift({
        name: crypto.randomUUID() + ".jpg",
        pending: !owner,
        url,
      });
    }
    if (photo && owner)
      photos =
        action === "approve"
          ? photos.map((p) =>
              p.name === photo.name ? { ...p, pending: false } : p,
            )
          : photos.filter((p) => p.name !== photo.name);
    if (action !== "list")
      try {
        localStorage.setItem(key, JSON.stringify(photos));
      } catch {
        throw new DisplayError(
          "Demoen er full. Slett noen bilder og prøv igjen.",
        );
      }
    return {
      couple: plan.wedding.couple,
      photos: photos.filter((p) => owner || !p.pending),
    };
  }
  const f = new FormData();
  f.set("token", token);
  f.set("owner", owner ? "yes" : "no");
  f.set("action", action);
  if (photo) {
    f.set("name", photo.name);
    f.set("pending", photo.pending ? "yes" : "no");
  }
  if (file) f.set("file", file, "bilde.jpg");
  const r = await fetch("/api/album", { method: "POST", body: f });
  if (!r.ok)
    throw new DisplayError(
      responseIssue(
        r,
        action === "upload"
          ? "PHOTO-001"
          : action === "approve" || action === "delete"
            ? "PHOTO-003"
            : "PHOTO-002",
        r.status === 404
          ? "Albumlenken er ikke lenger gyldig."
          : r.status === 409
            ? "Albumet har nådd grensen på 500 bilder."
            : r.status === 401
              ? "Last inn siden på nytt og logg inn."
              : r.status === 413
                ? "Bildet er for stort. Velg et mindre bilde."
                : r.status === 415
                  ? "Bildet kunne ikke leses. Velg et annet bilde."
                  : undefined,
      ),
    );
  return r.json();
}
export function Gallery({
  token,
  owner = false,
  sharing = true,
}: {
  token: string;
  owner?: boolean;
  sharing?: boolean;
}) {
  const [data, show] = useState<Gallery | null>(null),
    [error, fail] = useState(""),
    [notice, tell] = useState(""),
    [busy, working] = useState(false);
  const [photo, view] = useState<Photo | null>(null);
  const canvas = useRef<HTMLCanvasElement>(null);
  const url = location.origin + "/album#" + token;
  const refresh = useCallback(async () => {
    try {
      if (owner) await request(token, true, "prepare");
      const result = await request(token, owner, "list");
      show(result);
      fail("");
    } catch (e) {
      view(null);
      show(null);
      fail(explain(e, "PHOTO-002"));
    }
  }, [owner, token]);
  useEffect(() => {
    void refresh();
    const sync = () => {
      if (!document.hidden) void refresh();
    };
    const timer = setInterval(sync, 60000);
    window.addEventListener("storage", sync);
    document.addEventListener("visibilitychange", sync);
    return () => {
      clearInterval(timer);
      window.removeEventListener("storage", sync);
      document.removeEventListener("visibilitychange", sync);
    };
  }, [refresh]);
  async function process(code: Code, task: () => Promise<void>) {
    working(true);
    fail("");
    tell("");
    try {
      await task();
      await refresh();
    } catch (e) {
      fail(explain(e, code));
    } finally {
      working(false);
    }
  }
  return (
    <div className="space-y-5">
      {data && (
        <section className="panel flex flex-wrap items-center justify-between gap-4">
          <div className="max-w-xl space-y-4">
            <p className="eyebrow">Felles fotoalbum</p>
            <h2 className="text-3xl">{data.couple}</h2>
            {owner && !sharing ? (
              <p>
                Gjestetilgangen er stengt. Dere kan fortsatt administrere
                bildene.
              </p>
            ) : owner ? (
              <p>
                Alle med albumlenken kan laste opp og se godkjente bilder. Skriv
                ut koden til bordene. I forhåndsvisningen trengs også
                nettstedets passord.
              </p>
            ) : (
              <p>
                Del øyeblikkene fra feiringen. Brudeparet godkjenner bildene før
                de vises i albumet.
              </p>
            )}
            <p className="text-sm text-stone-600">
              Del bare bilder du har tillatelse til å dele. Bildene lagres som
              komprimerte kopier. Behold originalene.
            </p>
            <label>
              Legg til bilder
              <input
                type="file"
                accept="image/jpeg,image/png,image/webp"
                multiple
                disabled={busy}
                onChange={(e) => {
                  const files = Array.from(e.target.files || []);
                  e.target.value = "";
                  if (!files.length) return;
                  void process("PHOTO-001", async () => {
                    let count = 0;
                    for (const file of files) {
                      tell("Laster opp " + (count + 1) + " av " + files.length);
                      await request(
                        token,
                        owner,
                        "upload",
                        undefined,
                        await compress(file, token.startsWith("demo-")),
                      );
                      count++;
                    }
                    tell(
                      count +
                        " bilder " +
                        (owner ? "lagt til." : "sendt til godkjenning."),
                    );
                  });
                }}
              />
            </label>
          </div>
          {owner && sharing && (
            <div className="mx-auto text-center">
              <div className="print-sheet text-center">
                <p className="font-serif text-2xl">Del dine bilder</p>
                <p>{data.couple}</p>
                <QRCodeCanvas
                  size={900}
                  style={{ width: 190, height: 190, margin: "auto" }}
                  marginSize={4}
                  value={url}
                  ref={canvas}
                  title="Albumkode"
                />
                <p>Skann for å åpne albumet</p>
              </div>
              <div className="mt-3 flex flex-wrap justify-center gap-4">
                <button className="minor" onClick={() => window.print()}>
                  Skriv ut
                </button>
                <button
                  className="minor"
                  onClick={() => {
                    const a = document.createElement("a");
                    a.href = canvas.current!.toDataURL();
                    a.download = "Album-QR.png";
                    a.click();
                  }}
                >
                  Last ned QR-kode
                </button>
                <a
                  className="minor"
                  target="_blank"
                  rel="noreferrer"
                  href={url}
                >
                  Se album som gjest
                </a>
                <button
                  className="minor"
                  onClick={async () => {
                    try {
                      await navigator.clipboard.writeText(url);
                      tell("Lenken er kopiert.");
                    } catch {
                      tell("Se album som gjest og kopier adressen.");
                    }
                  }}
                >
                  Kopier lenke
                </button>
              </div>
            </div>
          )}
        </section>
      )}
      <button className="minor" disabled={busy} onClick={() => void refresh()}>
        Oppdater album
      </button>
      {notice && <p role="status">{notice}</p>}
      {error && <p role="alert">{error}</p>}
      {data && !data.photos.length && <p>Ingen bilder ennå.</p>}
      {data &&
        [true, false].map((pending) => {
          const group = data.photos.filter((p) => p.pending === pending);
          return group.length ? (
            <section key={String(pending)}>
              <h3 className="mb-3 text-xl">
                {pending ? "Godkjenn bilder" : "Delte bilder"} · {group.length}
              </h3>
              <div className="grid grid-cols-2 gap-4 sm:grid-cols-3 xl:grid-cols-5">
                {group.map((p, i) => (
                  <div
                    key={p.name}
                    className="overflow-hidden rounded-xl bg-white"
                  >
                    <button className="block w-full" onClick={() => view(p)}>
                      {/* eslint-disable-next-line @next/next/no-img-element */}
                      <img
                        className="aspect-square w-full object-cover"
                        loading="lazy"
                        alt={"Vis bilde " + (i + 1)}
                        src={p.url}
                      />
                    </button>
                    {owner && (
                      <div className="flex flex-wrap justify-around gap-3 p-3">
                        <button
                          className="minor"
                          disabled={busy}
                          onClick={async () => {
                            working(true);
                            fail("");
                            try {
                              const res = await fetch(p.url);
                              if (!res.ok) throw Error();
                              const a = document.createElement("a");
                              const objectUrl = URL.createObjectURL(
                                await res.blob(),
                              );
                              a.href = objectUrl;
                              a.download =
                                p.name.split("/").pop() || "bryllup.jpg";
                              a.click();
                              setTimeout(
                                () => URL.revokeObjectURL(objectUrl),
                                30000,
                              );
                            } catch {
                              fail(issue("PHOTO-004"));
                            } finally {
                              working(false);
                            }
                          }}
                        >
                          Last ned bilde
                        </button>
                        {pending && (
                          <button
                            disabled={busy}
                            className="minor"
                            onClick={() =>
                              process("PHOTO-003", async () => {
                                await request(token, true, "approve", p);
                              })
                            }
                          >
                            Godkjenn
                          </button>
                        )}
                        <button
                          className="minor"
                          disabled={busy}
                          onClick={() => {
                            if (confirm("Slette bildet permanent?"))
                              void process("PHOTO-003", async () => {
                                await request(token, true, "delete", p);
                              });
                          }}
                        >
                          Slett
                        </button>
                      </div>
                    )}
                  </div>
                ))}
              </div>
            </section>
          ) : null;
        })}
      {photo && (
        <dialog
          ref={(el) => {
            if (el && !el.open) el.showModal();
          }}
          onClose={() => view(null)}
          className="m-auto max-h-[90dvh] rounded-xl p-4 backdrop:bg-navy-950/80"
        >
          <button className="minor mb-3" onClick={() => view(null)}>
            Lukk
          </button>
          {/* eslint-disable-next-line @next/next/no-img-element */}
          <img
            src={photo.url}
            alt="Bryllupsbilde"
            className="max-h-[76dvh] object-contain"
          />
        </dialog>
      )}
    </div>
  );
}
export default function Album({
  w,
  save,
  demo,
  busy,
}: {
  w: Wedding;
  save: (w: Wedding) => Promise<boolean>;
  demo: boolean;
  busy: boolean;
}) {
  const token = w.album_token;
  const [day, setDay] = useState(today);
  useEffect(() => {
    const timer = setInterval(() => setDay(today()), 30000);
    return () => clearInterval(timer);
  }, []);
  const open = albumOpen(w, day);
  return (
    <div className="space-y-5">
      {token ? (
        <>
          <section className="panel space-y-3">
            <h2 className="text-2xl">Gjestetilgang</h2>
            <p role="status">
              {open
                ? w.album_until
                  ? "Åpent til og med " +
                    formatDate(w.album_until) +
                    " (norsk tid)."
                  : "Åpent uten sluttdato."
                : w.album_closed
                  ? "Deling er stoppet."
                  : "Lenken har utløpt."}
            </p>
            <form
              key={token + w.album_until}
              className="flex flex-wrap items-end gap-3"
              onSubmit={(e) => {
                e.preventDefault();
                const until = String(
                  new FormData(e.currentTarget).get("until") || "",
                );
                if (until && until < today()) return;
                void save({
                  ...w,
                  album_closed: false,
                  album_until: until || null,
                  album_token: albumOpen(w) ? token : crypto.randomUUID(),
                });
              }}
            >
              <label>
                Siste dag for gjester (valgfritt)
                <input
                  type="date"
                  name="until"
                  min={day}
                  max="9999-12-31"
                  defaultValue={open ? w.album_until || "" : ""}
                  disabled={busy}
                />
              </label>
              <button className="primary" disabled={busy}>
                {open ? "Lagre sluttdato" : "Åpne med ny QR-kode"}
              </button>
              {open && (
                <button
                  type="button"
                  className="minor"
                  disabled={busy}
                  onClick={() => {
                    if (
                      confirm(
                        "Stopp visning og opplasting for gjester? Bildene beholdes. Ved ny deling får dere en ny QR-kode.",
                      )
                    )
                      void save({
                        ...w,
                        album_closed: true,
                        album_token: crypto.randomUUID(),
                      });
                  }}
                >
                  Stopp deling nå
                </button>
              )}
            </form>
            <p className="text-sm">
              Tomt datofelt gir tilgang uten tidsgrense. Når delingen stopper,
              beholder dere bildene. Allerede utstedte bildelenker kan virke i
              inntil 10 minutter.
            </p>
          </section>
          <Gallery
            key={token}
            token={(demo ? "demo-" : "") + token}
            owner
            sharing={open}
          />
        </>
      ) : (
        <div className="panel space-y-4">
          <h2 className="text-3xl">Samle gjestenes bilder</h2>
          <p>
            Lag én felles QR-kode for hele bryllupet. Du godkjenner bildene før
            de deles med andre gjester.
          </p>
          <button
            className="primary"
            disabled={busy}
            onClick={() => save({ ...w, album_token: crypto.randomUUID() })}
          >
            Opprett fotoalbum
          </button>
        </div>
      )}
      {token && open && (
        <button
          className="minor"
          disabled={busy}
          onClick={() => {
            if (
              confirm(
                "Erstatt albumlenken? Gamle QR-koder slutter å virke. Allerede åpne bildelenker kan virke i inntil 10 minutter.",
              )
            )
              void save({ ...w, album_token: crypto.randomUUID() });
          }}
        >
          Bytt albumlenke og QR-kode
        </button>
      )}
    </div>
  );
}
