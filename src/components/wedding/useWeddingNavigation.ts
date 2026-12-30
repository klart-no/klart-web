/** Own page selection, saved bookmarks and the unsaved form and seating guards. */
import type { Service } from "@/components/market/shared";

import { pageFromHash, pageHash, type PlannerPage } from "@/lib/plannerPages";
import { useEffect, useRef, useState } from "react";
export function useWeddingNavigation(busy: boolean) {
  const [tab, showTab] = useState(() => pageFromHash(location.hash));
  const [service, setService] = useState<Service>();
  const [remind, reminder] = useState(false);
  // Each mounted form owns its own draft. Failed submissions leave the marker intact.
  const panel = useRef<HTMLDivElement>(null);
  useEffect(() => {
    function warn(e: BeforeUnloadEvent) {
      if (!panel.current?.querySelector("form[data-draft]")) return;
      e.preventDefault();
      e.returnValue = "";
    }
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, []);
  const [dirty, markDirty] = useState(false);
  function setTab(page: PlannerPage, request?: Service, follow = false) {
    if (busy || page === tab) return;
    if (dirty && !confirm("Forlate siden uten å lagre bordplanen?")) return;
    if (
      panel.current?.querySelector("form[data-draft]") &&
      !confirm("Forlate siden uten å lagre skjemaet?")
    )
      return;

    setService(request);
    reminder(follow);
    markDirty(false);
    history.replaceState(null, "", pageHash(page));
    // Keep the desktop tools in view when moving between sections.
    const board = panel.current?.parentElement;
    const top =
      board && window.matchMedia("(min-width: 1024px)").matches
        ? board.getBoundingClientRect().top + window.scrollY - 24
        : 0;
    window.scrollTo({ top, behavior: "instant" });

    showTab(page);
  }
  return { tab, showTab, service, remind, panel, dirty, markDirty, setTab };
}
