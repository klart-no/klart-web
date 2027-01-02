"use client";
import { useEffect, useRef, useState } from "react";
import { uploadClass } from "@/components/ui/formStyles";
import { maxBytes, types } from "@/lib/supplier";
import { useTranslations } from "next-intl";

// Keep the native file list in sync with what the supplier sees. Submission reads it directly.
export default function UploadField(props: {
  label: string;
  hint: string;
  accept: string;
  multiple?: boolean;
  onFiles: (files: FileList) => void;
}) {
  const t = useTranslations("Signup");
  const input = useRef<HTMLInputElement>(null);
  const [files, setFiles] = useState<File[]>([]);
  const [error, show] = useState("");
  const [urls, setUrls] = useState<string[]>([]);
  const images = props.accept.startsWith("image");
  useEffect(() => {
    const next = images
      ? files.slice(0, 6).map((file) => URL.createObjectURL(file))
      : [];
    setUrls(next);
    return () => next.forEach((url) => URL.revokeObjectURL(url));
  }, [files, images]);
  function apply(next: File[]) {
    const field = input.current;
    if (!field) return;
    const transfer = new DataTransfer();
    next.forEach((file) => transfer.items.add(file));
    field.files = transfer.files;
    props.onFiles(field.files);
    setFiles(next);
    show("");
  }
  function add(picked: FileList | null) {
    if (!picked?.length) {
      apply(files);
      return;
    }
    const valid = Array.from(picked).filter(
      (f) =>
        Object.hasOwn(types, f.type) &&
        f.type.startsWith(images ? "image/" : "video/") &&
        f.size > 0 &&
        f.size <= maxBytes,
    );
    const next = props.multiple ? [...files] : valid.length ? [] : [...files];
    for (const f of valid)
      if (
        !next.some(
          (old) =>
            old.name === f.name &&
            old.size === f.size &&
            old.lastModified === f.lastModified,
        )
      )
        next.push(f);
    const skipped = picked.length - valid.length;
    apply(next);
    if (skipped)
      show(t("skipped", { count: skipped }));
  }
  return (
    <div className="min-w-0 space-y-2">
      <p className="text-sm font-medium text-stone-700">{props.label}</p>
      <label
        className={
          uploadClass + " focus-within:ring-2 focus-within:ring-navy-700"
        }
      >
        <span className="break-all">
          {files.length
            ? props.multiple
              ? t("addMore", { count: files.length })
              : t("replaceFile")
            : props.hint}
        </span>
        <input
          ref={input}
          aria-label={props.label}
          type="file"
          accept={
            images
              ? "image/jpeg,image/png,image/webp,image/avif"
              : "video/mp4,video/quicktime,video/webm"
          }
          multiple={props.multiple}
          className="sr-only"
          onChange={(e) => add(e.currentTarget.files)}
        />
      </label>
      {error && (
        <p role="alert" className="text-sm text-red-800">
          {error}
        </p>
      )}
      {!!urls.length && (
        <div className="grid grid-cols-3 gap-2">
          {urls.map((url, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={url}
              src={url}
              alt={t("previewN", { n: i + 1 })}
              className="aspect-square w-full rounded-xl object-cover"
            />
          ))}
        </div>
      )}
      {!!files.length && (
        <details>
          <summary className="cursor-pointer text-sm underline">
            {t("seeRemove", { count: files.length })}
          </summary>
          <ul className="max-h-56 overflow-y-auto text-sm">
            {files.map((file, i) => (
              <li
                className="flex items-center justify-between gap-3 border-b border-stone-100 py-2"
                key={i}
              >
                <span className="break-all">{file.name}</span>
                <button
                  type="button"
                  className="shrink-0 p-2 underline"
                  aria-label={t("removeFile", { name: file.name })}
                  onClick={() => apply(files.filter((_, index) => index !== i))}
                >
                  {t("remove")}
                </button>
              </li>
            ))}
          </ul>
        </details>
      )}
    </div>
  );
}
