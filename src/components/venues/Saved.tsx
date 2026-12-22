"use client";
import { useState, useEffect } from "react";
const key = "nordic.saved.venues";
export function useSaved() {
  const [ids, setIds] = useState<string[] | null>(null);
  const [error, setError] = useState(false);
  useEffect(() => {
    function sync() {
      try {
        const data = JSON.parse(localStorage.getItem(key) ?? "[]");
        setIds(
          Array.isArray(data) ? data.filter((x) => typeof x === "string") : [],
        );
      } catch {
        setIds([]);
        setError(true);
      }
    }
    sync();
    window.addEventListener("storage", sync);
    window.addEventListener(key, sync);
    return () => {
      window.removeEventListener("storage", sync);
      window.removeEventListener(key, sync);
    };
  }, []);
  function toggle(slug: string) {
    if (!ids) return;
    try {
      localStorage.setItem(
        key,
        JSON.stringify(
          ids.includes(slug) ? ids.filter((x) => x !== slug) : [...ids, slug],
        ),
      );
      window.dispatchEvent(new Event(key));
    } catch {
      setError(true);
    }
  }
  return { ids, toggle, error };
}
export function SaveButton({ slug, name }: { slug: string; name: string }) {
  const { ids, toggle, error } = useSaved();
  const active = ids?.includes(slug);
  return (
    <div className="absolute top-3 right-3 z-10">
      <button
        type="button"
        disabled={!ids}
        aria-pressed={!!active}
        aria-label={active ? "Fjern " + name + " fra lagrede" : "Lagre " + name}
        onClick={() => toggle(slug)}
        className="grid size-11 place-items-center rounded-full bg-white text-2xl text-navy-900 shadow-sm hover:bg-gold-100"
      >
        {active ? "♥" : "♡"}
      </button>
      {error && (
        <span role="alert" className="bg-white p-1 text-xs">
          Lagring er blokkert
        </span>
      )}
    </div>
  );
}
