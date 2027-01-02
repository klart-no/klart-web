"use client";
import { useState, useRef } from "react";
import { useTranslations } from "next-intl";
import PlaceholderImage from "@/components/ui/PlaceholderImage";
import type { VenueImage } from "@/types/venue";
export default function VenueGallery({ images }: { images: VenueImage[] }) {
  const t = useTranslations("Venues");
  const [active, setActive] = useState(0);
  const start = useRef<number | null>(null);
  const modal = useRef<HTMLDialogElement>(null);
  function move(step: number) {
    setActive((i) => (i + step + images.length) % images.length);
  }
  if (!images.length) return null;
  function controls() {
    return (
      images.length > 1 && (
        <div className="absolute inset-x-0 bottom-4 flex justify-center">
          <div className="flex items-center gap-3 rounded-full bg-navy-950/90 px-2 text-white">
            <button
              type="button"
              aria-label={t("prevImage")}
              className="size-11"
              onClick={() => move(-1)}
            >
              ←
            </button>
            <span aria-live="polite" className="text-sm">
              {active + 1} / {images.length}
            </span>
            <button
              type="button"
              aria-label={t("nextImage")}
              className="size-11"
              onClick={() => move(1)}
            >
              →
            </button>
          </div>
        </div>
      )
    );
  }
  return (
    <section
      aria-label={t("galleryLabel")}
      onKeyDown={(e) => {
        if (e.key === "ArrowRight") move(1);
        if (e.key === "ArrowLeft") move(-1);
      }}
      onTouchStart={(e) => {
        start.current = e.touches[0].clientX;
      }}
      onTouchEnd={(e) => {
        if (start.current !== null) {
          const diff = start.current - e.changedTouches[0].clientX;
          if (Math.abs(diff) > 50) move(diff > 0 ? 1 : -1);
        }
        start.current = null;
      }}
    >
      <div className="grid h-80 gap-2 overflow-hidden rounded-2xl sm:grid-cols-3">
        <div className="relative col-span-full sm:col-span-2">
          <button
            type="button"
            aria-label={t("galleryOpen")}
            className="absolute inset-0"
            onClick={() => modal.current?.showModal()}
          >
            <PlaceholderImage
              image={images[active]}
              className="h-full w-full"
            />
          </button>
          {controls()}
        </div>
        <div className="hidden min-h-0 grid-rows-2 gap-2 sm:grid">
          {[1, 2]
            .filter((step) => step < images.length)
            .map((step) => {
              const i = (active + step) % images.length;
              return (
                <button
                  className="min-h-0 overflow-hidden"
                  key={step}
                  type="button"
                  aria-label={t("showImage", { n: i + 1 })}
                  onClick={() => setActive(i)}
                >
                  <PlaceholderImage
                    image={images[i]}
                    className="h-full w-full"
                  />
                </button>
              );
            })}
        </div>
      </div>
      <dialog
        ref={modal}
        aria-label={t("galleryDialog")}
        className="fixed m-auto h-[80dvh] w-[95vw] max-w-5xl rounded-xl backdrop:bg-navy-950/85"
      >
        <PlaceholderImage
          image={images[active]}
          className="h-full w-full !object-contain"
        />
        <button
          type="button"
          aria-label={t("galleryClose")}
          onClick={() => modal.current?.close()}
          className="absolute top-4 right-4 size-11 rounded-full bg-white text-2xl"
        >
          ×
        </button>
        {controls()}
      </dialog>
    </section>
  );
}
