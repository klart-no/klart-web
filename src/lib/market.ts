// Only this small projection of a draft is shared with the other party.
export type Requirement = { name: string; level: "must" | "wish" };
export type Details = {
  time: string;
  facts: string[];
  requirements: Requirement[];
};
export type Line = {
  name: string;
  state: "included" | "extra" | "no";
  price: number;
};
export type Draft = Record<string, string>;
export const levels = {
  must: "Må ha",
  wish: "Ønskelig",
  off: "Ikke nødvendig",
  venue: "Finnes på lokalet",
  maybe: "Usikker",
};
export const equipment = [
  "Lydanlegg",
  "DJ-utstyr",
  "Dansegulvbelysning",
  "Stemningslys",
  "Trådløse mikrofoner",
  "Røykmaskin",
  "Projektor og skjerm",
  "Høyttalere til vielsen",
];
export function options(service: string, media: string) {
  if (service === "dj")
    return [
      ...equipment,
      "Musikk til middagen",
      "Koordinere første dans",
      "Ta imot låtønsker",
      "Konferansier / MC",
      "Mulighet for overtid",
      "Erfaring med flerkulturelle bryllup",
    ];
  if (service === "rental")
    return [
      "Montering",
      "Demontering",
      "Henting etter festen",
      "Teknisk hjelp",
      "Rekvisitter",
      "Ekstra leietid",
    ];
  if (service === "venue")
    return [
      "Eksklusiv bruk",
      "Medbrakt mat",
      "Medbrakt drikke",
      "Kjøkken",
      "Bord og stoler",
      "Rengjøring",
      "Vakthold",
      "Overnatting",
      "Parkering",
      "Trinnfri adkomst",
      "Dansegulv",
      "Scene",
      "Uteområde",
      "Tilgang dagen før",
    ];
  const photo = media !== "Kun video",
    video = media !== "Kun foto";
  return [
    "Forberedelser · person 1",
    "Forberedelser · person 2",
    "First look",
    "Vielse",
    "Portretter",
    "Familie og grupper",
    "Middag",
    "Taler",
    "Kakeskjæring",
    "Første dans",
    "Fest",
    "Hele dagen",
    "Forlovelsesfotografering",
    ...(photo
      ? [
          "Fysisk album",
          "Nettgalleri",
          "Forhåndsvisning innen 72 timer",
          "Råfiler",
        ]
      : []),
    ...(video
      ? [
          "Droneopptak",
          "Bryllupsfilm",
          "Hele vielsen på video",
          "Alle taler på video",
          "Høydepunkter (3–5 min)",
          "Vertikal video",
          "Profesjonelt lydopptak",
          "Redigering samme dag",
        ]
      : []),
  ];
}
function minutes(t: string) {
  const [h, m] = t.split(":").map(Number);
  return h * 60 + m;
}
export function span(start: string, end: string) {
  if (!start || !end) return 0;
  return (minutes(end) - minutes(start) + 1440) % 1440;
}
export function duration(n: number) {
  return [
    Math.floor(n / 60) ? Math.floor(n / 60) + " t" : "",
    n % 60 ? (n % 60) + " min" : "",
  ]
    .filter(Boolean)
    .join(" ");
}
export function schedule(d: Draft) {
  const fixed = d.mode === "Fast tidspunkt",
    undecided = d.mode === "Ikke bestemt";
  const window = undecided ? 0 : span(d.start, d.end);
  const work = fixed ? window : Math.round(+d.hours * 60) || 0;
  const clock = window
    ? d.start + "–" + d.end + (d.end < d.start ? " (+1 dag)" : "")
    : "";
  const time = [
    d.mode,
    clock && (fixed ? clock : "ønsket tidsrom " + clock),
    duration(work),
  ]
    .filter(Boolean)
    .join(" · ");
  let error = "";
  if (!undecided && (fixed || d.start || d.end) && !window)
    error = "Velg både start og slutt med ulike klokkeslett.";
  else if (work < 1 || work > 1440)
    error = "Oppgi ønsket varighet, opptil 24 timer.";
  else if (window && work > window)
    error = "Tidsrommet er kortere enn ønsket arbeidstid.";
  return { time, work, error };
}
export function project(service: string, d: Draft): Details {
  const { time } = schedule(d);
  const facts: string[] = [],
    requirements: Requirement[] = [{ name: time, level: "must" }];
  function fact(label: string, key: string, required = false) {
    const value = d[key]?.trim();
    if (!value) return;
    const name = label + " · " + value;
    if (required && value !== "Ikke bestemt" && value !== "Åpen for forslag")
      requirements.push({ name, level: "must" });
    else facts.push(name);
  }
  fact("Type lokale", "place");
  fact("Miljø", "environment");
  if (service === "dj") {
    fact("Spilletid (timer)", "play", true);
    fact("Rigging fra", "setup");
    fact("Spilleøkter", "sets");
    fact("Musikk og tradisjoner", "genres");
    fact("Språk", "language");
  } else if (service === "rental") {
    fact("Utstyr og antall", "items", true);
    fact("Levering", "transport", true);
    fact("Adkomst", "access");
    fact("Retur", "returns");
  } else if (service === "photographer") {
    fact("Tjeneste", "media", true);
    fact("Antall fotografer", "staff", true);
    fact("Steder", "places");
    fact("Stil", "style");
    if (d.media !== "Kun video") {
      fact("Bilder", "prints", true);
      fact("Redigerte bilder", "images", true);
    }
    if (d.media !== "Kun foto") fact("Videolevering", "video", true);
    fact("Leveringsfrist", "delivery", true);
  } else {
    fact("Sitteplasser", "seats", true);
    fact("Ståplasser", "standing");
    fact("Rom", "rooms");
    fact("Parkeringsplasser", "parking");
    fact("Scene og dansegulv", "size");
    fact("Dekorasjoner", "decor");
    fact("Åpent til", "closing", true);
  }
  for (const name of options(service, d.media)) {
    const level = d[name];
    if (level === "must" || level === "wish")
      requirements.push({ name, level });
    else if (level === "venue" || level === "maybe" || level === "off")
      facts.push(name + " · " + levels[level]);
  }
  return { time, facts, requirements };
}
export function evaluateOffer(
  requirements: Requirement[],
  lines: Line[],
  selected: string[],
) {
  const extras = lines.filter(
    (l) => l.state === "extra" && selected.includes(l.name),
  );
  const covered = new Set(
    [...lines.filter((l) => l.state === "included"), ...extras].map(
      (l) => l.name,
    ),
  );
  const count = (level: Requirement["level"]) =>
    requirements.filter((r) => r.level === level && covered.has(r.name)).length;
  return {
    extras,
    additional: extras.reduce((sum, l) => sum + l.price, 0),
    must: count("must"),
    wish: count("wish"),
    complete: requirements.every(
      (r) => r.level !== "must" || covered.has(r.name),
    ),
  };
}

// The database stores either a complete interval or no budget. Zero encodes a ceiling only.
export function requestBudget(low = "", high = "") {
  if (!low && !high) return { low: "", high: "" };
  if (
    !high ||
    !Number.isInteger(+high) ||
    +high > 100000000 ||
    !Number.isInteger(+low) ||
    +low < 0 ||
    +low >= +high
  )
    return null;
  return { low: low || "0", high };
}
