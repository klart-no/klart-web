"use client";
import { useEffect, useState } from "react";
import { Gallery } from "@/components/wedding/Album";
export default function AlbumPage() {
  const [token, set] = useState("");
  useEffect(() => {
    const read = () => set(location.hash.slice(1));
    read();
    window.addEventListener("hashchange", read);
    return () => window.removeEventListener("hashchange", read);
  }, []);
  return (
    <div className="planner">
      {token ? (
        <Gallery key={token} token={token} />
      ) : (
        <p>Bruk den komplette albumlenken fra brudeparet.</p>
      )}
    </div>
  );
}
