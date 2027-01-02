// Menyen på siden. Legg til / fjern kategorier her – menyen oppdateres automatisk.
// Tekstene ligger i src/i18n/messages (Nav), slik at de kan oversettes.

export type NavParent = "venues" | "dj" | "photographer" | "equipment" | "cards";
export type NavChild =
  | "findRental"
  | "photobooth"
  | "photowall"
  | "weddingCar"
  | "otherEquipment";
export type NavItem = {
  id: NavParent;
  href: string;
  children?: { id: NavChild; href: string }[];
};

export const navigation: NavItem[] = [
  { id: "venues", href: "/selskapslokaler" },
  { id: "dj", href: "/dj" },
  { id: "photographer", href: "/fotograf" },
  {
    id: "equipment",
    href: "/utstyr",
    children: [
      { id: "findRental", href: "/utstyr/utleiere" },
      { id: "photobooth", href: "/utstyr/fotoboks" },
      { id: "photowall", href: "/utstyr/fotovegg" },
      { id: "weddingCar", href: "/utstyr/bryllupsbil" },
      { id: "otherEquipment", href: "/utstyr/annet" },
    ],
  },
  { id: "cards", href: "/bryllupskort" },
];
