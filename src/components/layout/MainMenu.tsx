"use client";

// Menyknappen øverst til venstre. Innholdet styres fra src/config/navigation.ts.
import { Link } from "@/i18n/navigation";
import { useState } from "react";
import { navigation, type NavItem } from "@/config/navigation";
import { useTranslations } from "next-intl";

export default function MainMenu() {
  const t = useTranslations("Shell");
  const [open, setOpen] = useState(false);
  const close = () => setOpen(false);

  return (
    <>
      <button
        onClick={() => setOpen(true)}
        aria-label={t("openMenu")}
        className="flex items-center gap-2 rounded-full border border-gold-400/60 px-4 py-2 text-sm font-medium text-gold-100 hover:bg-white/10"
      >
        <span className="text-lg leading-none">☰</span> {t("menu")}
      </button>

      {open && (
        <div className="fixed inset-0 z-50 flex">
          <nav className="h-full w-80 max-w-[85vw] overflow-y-auto bg-white p-6 shadow-xl">
            <div className="mb-6 flex items-center justify-between">
              <span className="text-lg font-semibold">
                {t("whatToOrder")}
              </span>
              <button
                onClick={close}
                aria-label={t("closeMenu")}
                className="text-2xl"
              >
                ×
              </button>
            </div>
            <ul className="space-y-1">
              <li>
                <Link
                  href="/mitt-bryllup"
                  onClick={close}
                  className="block rounded-lg bg-navy-900 p-3 text-white"
                >
                  {t("myWedding")}
                </Link>
              </li>
              <li>
                <Link
                  href="/leverandor/min-bedrift"
                  onClick={close}
                  className="block rounded-lg p-3"
                >
                  {t("myBusiness")}
                </Link>
              </li>
              {navigation.map((item) => (
                <MenuItem key={item.href} item={item} onNavigate={close} />
              ))}
              <li>
                <Link
                  href="/leverandor"
                  onClick={close}
                  className="block rounded-lg bg-gold-100 p-3"
                >
                  {t("becomeSupplier")}
                </Link>
              </li>
            </ul>
          </nav>
          <button
            aria-label={t("closeMenu")}
            onClick={close}
            className="flex-1 bg-black/30"
          />
        </div>
      )}
    </>
  );
}

function MenuItem({
  item,
  onNavigate,
}: {
  item: NavItem;
  onNavigate: () => void;
}) {
  const t = useTranslations("Shell");
  const nav = useTranslations("Nav");
  const [expanded, setExpanded] = useState(false);

  if (!item.children) {
    return (
      <li>
        <Link
          href={item.href}
          onClick={onNavigate}
          className="block rounded-lg px-3 py-3 hover:bg-stone-100"
        >
          {nav(`${item.id}.label`)}
          {item.href === "/bryllupskort" && t("soonInline")}
        </Link>
      </li>
    );
  }

  return (
    <li>
      <button
        onClick={() => setExpanded(!expanded)}
        aria-expanded={expanded}
        className="flex w-full items-center justify-between rounded-lg px-3 py-3 text-start hover:bg-stone-100"
      >
        {nav(`${item.id}.label`)}
        <span className={`transition ${expanded ? "rotate-180" : ""}`}>▾</span>
      </button>
      {expanded && (
        <ul className="ml-3 border-l border-stone-200 pl-3">
          {item.children.map((child) => (
            <li key={child.href}>
              <Link
                href={child.href}
                onClick={onNavigate}
                className="flex items-center justify-between rounded-lg px-3 py-2 text-stone-700 hover:bg-stone-100"
              >
                {nav(child.id)}
              </Link>
            </li>
          ))}
          <li>
            <Link
              href="/leverandor"
              onClick={onNavigate}
              className="block rounded-lg bg-gold-100 p-3"
            >
              {t("becomeSupplier")}
            </Link>
          </li>
        </ul>
      )}
    </li>
  );
}
