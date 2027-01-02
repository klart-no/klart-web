import Image from "next/image";
import { Link } from "@/i18n/navigation";

type Card = { label: string; href: string; image: string; hint: string };
export default function CategoryGrid({ cards }: { cards: Card[] }) {
  const five = cards.length === 5;
  return (
    <div
      className={
        "grid gap-3 sm:gap-4 " +
        (five
          ? "grid-cols-2 lg:grid-cols-5"
          : cards.length === 3
            ? "grid-cols-1 sm:grid-cols-3"
            : "grid-cols-2 md:grid-cols-4")
      }
    >
      {cards.map(({ label, href, image, hint }) => (
        <Link
          key={label}
          href={href}
          className={
            "group relative isolate flex min-h-40 flex-col justify-end overflow-hidden rounded-2xl bg-navy-900 p-4 text-white sm:p-5 lg:aspect-[5/4] " +
            (five ? "last:col-span-2 lg:last:col-span-1" : "")
          }
        >
          <Image
            unoptimized
            fill
            src={"/home/" + image + ".webp"}
            alt=""
            className="-z-20 object-cover transition-transform duration-500 motion-safe:group-hover:scale-105"
          />
          <div className="absolute inset-0 -z-10 bg-linear-to-t from-navy-950/95 via-navy-950/30 to-transparent" />
          <span className="font-serif text-xl leading-tight sm:text-2xl xl:text-3xl">
            {label}
          </span>
          <span className="mt-2 text-sm font-medium text-gold-100">
            {hint} →
          </span>
        </Link>
      ))}
    </div>
  );
}
