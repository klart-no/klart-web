"use client";
import { useEffect, useState } from "react";
// Felt for å velge filer (bilder eller video). Selve opplastingen kobles på med Supabase.
import { uploadClass } from "@/components/ui/formStyles";

export default function UploadField(props: {
  label: string;
  hint: string;
  accept: string;
  multiple?: boolean;
  onFiles: (files: FileList) => void;
}) {
  const [files, setFiles] = useState<File[]>([]);
  const [urls, setUrls] = useState<string[]>([]);
  useEffect(() => {
    const urls = files.map((file) => URL.createObjectURL(file));
    setUrls(urls);
    return () => urls.forEach((url) => URL.revokeObjectURL(url));
  }, [files]);
  return (
    <div className="space-y-1.5">
      <p className="text-sm font-medium text-stone-700">{props.label}</p>
      <label className={uploadClass}>
        <span>{props.hint}</span>
        <input
          type="file"
          accept={props.accept}
          multiple={props.multiple}
          className="sr-only"
          onChange={(e) => {
            if (e.target.files) {
              props.onFiles(e.target.files);
              setFiles(
                Array.from(e.target.files)
                  .filter((file) =>
                    /^(image\/(jpeg|webp|png|avif|gif))$/.test(file.type),
                  )
                  .slice(0, 6),
              );
            }
          }}
        />
      </label>
      {urls.length > 0 && (
        <div className="grid grid-cols-3 gap-2">
          {urls.map((url, i) => (
            // eslint-disable-next-line @next/next/no-img-element
            <img
              key={url}
              src={url}
              alt={"Forhåndsvisning " + (i + 1)}
              className="aspect-square w-full rounded-xl object-cover"
            />
          ))}
        </div>
      )}
    </div>
  );
}
