import type { Kind } from "../../../lib/supplier.ts";
import type { Listing } from "../../../components/hub/model.ts";

type Package = { name: string; price: number; includes: string };
export type Supplier = {
  slug: string;
  kind: Kind;
  name: string;
  region: string;
  image: string;
  about: string;
  tags: string[];
  packages: Package[];
  service?: string;
  deliveryTime?: string;
};
export const catalog: Supplier[] = [
  {
    slug: "kveld",
    kind: "dj",
    name: "DJ Kveldsgløtt",
    region: "Rogaland",
    image: "dj",
    about:
      "Fra rolig jazz under middagen til disco på dansegulvet. Vi avtaler åpningslåten og de viktigste ønskene på forhånd.",
    tags: ["Disco", "Pop", "Jazz"],
    packages: [
      {
        name: "Dansegulv",
        price: 7900,
        includes: "4 timer med DJ, lyd for 80 gjester og rigging.",
      },
      {
        name: "Hele kvelden",
        price: 11900,
        includes: "6 timer med DJ, dansegulvlys, lyd og trådløs mikrofon.",
      },
    ],
  },
  {
    slug: "puls",
    kind: "dj",
    name: "Fjordpuls DJ",
    region: "Vestland",
    image: "firmafest",
    about:
      "En kveld med klubbmusikk, norske favoritter og egne mikser. Passer like godt til firmafest som til et stort bryllup.",
    tags: ["House", "R&B", "Pop"],
    packages: [
      {
        name: "Klubb",
        price: 9900,
        includes: "4 timer med DJ, lyd for 120 gjester, lys og rigging.",
      },
      {
        name: "Klubb pluss",
        price: 14500,
        includes: "6 timer med DJ, lyd for 150 gjester, lys og to mikrofoner.",
      },
    ],
  },
  {
    slug: "vinyl",
    kind: "dj",
    name: "Vinyl ved fjorden",
    region: "Oslo og Viken",
    image: "selskap",
    about:
      "Et nedtonet vinylsett til hagefest, mottakelse eller jubileum. Du velger stemningen, vi tar med platespillerne.",
    tags: ["Soul", "Jazz", "Funk"],
    packages: [
      {
        name: "Aperitiff",
        price: 5500,
        includes: "2 timer med vinyl-DJ og kompakt lydanlegg for 50 gjester.",
      },
      {
        name: "Middag og dans",
        price: 8500,
        includes: "4 timer med vinyl-DJ, lyd for 80 gjester og mikrofon.",
      },
    ],
  },
  {
    slug: "lys",
    kind: "photographer",
    name: "Fjelllys Foto",
    region: "Vestland",
    image: "bryllup",
    about:
      "Naturlige portretter ute og små øyeblikk mellom talene. Vi finner en reserveplass i tilfelle regn.",
    tags: ["Dokumentarisk", "Lys og luftig"],
    service: "foto",
    deliveryTime: "4 uker",
    packages: [
      {
        name: "Seremoni",
        price: 12500,
        includes: "3 timer, minst 120 redigerte bilder og privat galleri.",
      },
      {
        name: "Heldag",
        price: 29500,
        includes: "10 timer, minst 500 redigerte bilder og privat galleri.",
      },
    ],
  },
  {
    slug: "linse",
    kind: "photographer",
    name: "Linse & Løv",
    region: "Rogaland",
    image: "fotograf",
    about:
      "En fotograf og en filmskaper følger dagen fra to vinkler. Dere får både portretter og en kort film med lyd fra feiringen.",
    tags: ["Editorial", "Dokumentarisk"],
    service: "begge",
    deliveryTime: "6 uker",
    packages: [
      {
        name: "Halvdag",
        price: 22500,
        includes: "5 timer, 200 bilder og en film på 2 minutter.",
      },
      {
        name: "Fortellingen",
        price: 38500,
        includes: "10 timer, 450 bilder, film på 5 minutter og lyd fra talene.",
      },
    ],
  },
  {
    slug: "stille",
    kind: "photographer",
    name: "Stille Søndag Studio",
    region: "Trøndelag",
    image: "konfirmasjon",
    about:
      "Klassiske familiebilder og detaljer fra bord, drakter og blomster. Vi setter av god tid til gruppebilder.",
    tags: ["Klassisk", "Fine art"],
    service: "foto",
    deliveryTime: "2 uker",
    packages: [
      {
        name: "Portrett",
        price: 4900,
        includes: "1 time og 15 redigerte portretter i digitalt galleri.",
      },
      {
        name: "Familiefest",
        price: 10500,
        includes: "3 timer, 90 bilder og fem trykk i 20 × 30 cm.",
      },
    ],
  },
  {
    slug: "blink",
    kind: "rental",
    name: "Blinkboks",
    region: "Rogaland",
    image: "utleie",
    about:
      "Fotoboks i eik med mykt lys. Vi monterer den før gjestene kommer og henter den etter festen.",
    tags: ["Fotoboks", "Rekvisitter"],
    packages: [
      {
        name: "Digital",
        price: 2900,
        includes: "Fotoboks i 5 timer, rekvisitter og digitalt galleri.",
      },
      {
        name: "Papir",
        price: 4900,
        includes: "Fotoboks i 8 timer, galleri, bakvegg og 200 utskrifter.",
      },
    ],
  },
  {
    slug: "langbord",
    kind: "rental",
    name: "Langbord Atelier",
    region: "Vestland",
    image: "lokaler",
    about:
      "Dekk langbord med lin, keramikk og klart glass. Utstyret leveres dagen før og hentes uten at dere trenger å vaske opp.",
    tags: ["Servise", "Borddekking", "Lin"],
    packages: [
      {
        name: "Lite selskap",
        price: 3200,
        includes: "Servise, bestikk, glass og linservietter til 30 personer.",
      },
      {
        name: "Stort selskap",
        price: 7600,
        includes:
          "Servise, bestikk, glass, linservietter og duker til 80 personer.",
      },
    ],
  },
  {
    slug: "kake",
    kind: "rental",
    name: "Lille kakebord",
    region: "Agder",
    image: "bursdag",
    about:
      "Bygg et dessertbord i flere høyder med porselen, stettfat og lys. Kaker og annen mat bestilles separat.",
    tags: ["Kakebord", "Dekor", "Lys"],
    packages: [
      {
        name: "Kakefest",
        price: 1450,
        includes:
          "Fem stettfat, tre serveringsbrett og ti lysestaker i ett døgn.",
      },
      {
        name: "Dessertbar",
        price: 2950,
        includes: "To bord, duker, åtte fat, lysestaker, skilt og montering.",
      },
    ],
  },
];

export function demoListing(s: Supplier): Listing {
  const prices = s.packages.map((p) => p.price);
  return {
    id: s.slug,
    slug: s.slug,
    name: s.name,
    region: s.region,
    kind: s.kind,
    about: s.about,
    price_min: Math.min(...prices),
    price_max: Math.max(...prices),
    owner_user_id: "",
    contact_email: "",
    updated_at: "",
    status: "draft",
    listing_busy_dates: [],
    details: {
      travel: "Hele Norge",
      service: s.service,
      deliveryTime: s.deliveryTime,
      ...(s.kind === "dj"
        ? { genres: s.tags }
        : s.kind === "photographer"
          ? { styles: s.tags }
          : { equipment: s.tags.join(", ") }),
      packages: s.packages.map((p) => ({ ...p, price: String(p.price) })),
    },
  };
}
