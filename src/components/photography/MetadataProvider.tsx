"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  type ReactNode,
} from "react";

/**
 * Whether camera metadata captions are shown.
 *
 * Off by default and remembered per visitor, so the photographs are the only
 * thing on screen until someone deliberately asks for the technical detail.
 */

type MetadataContextValue = {
  showMetadata: boolean;
  toggleMetadata: () => void;
};

const MetadataContext = createContext<MetadataContextValue>({
  showMetadata: false,
  toggleMetadata: () => {},
});

const STORAGE_KEY = "photography:show-metadata";

export function MetadataProvider({ children }: { children: ReactNode }) {
  const [showMetadata, setShowMetadata] = useState(false);

  // Restore the preference after mount so the server and first client render
  // agree (both start with metadata hidden). Deferred to the next frame rather
  // than set synchronously, matching the pattern used elsewhere in the site.
  useEffect(() => {
    let stored = false;
    try {
      stored = window.localStorage.getItem(STORAGE_KEY) === "true";
    } catch {
      // Private-mode storage failures are not worth surfacing.
      return;
    }

    if (!stored) return;

    const raf = requestAnimationFrame(() => setShowMetadata(true));
    return () => cancelAnimationFrame(raf);
  }, []);

  const toggleMetadata = useCallback(() => {
    setShowMetadata((previous) => {
      const next = !previous;
      try {
        window.localStorage.setItem(STORAGE_KEY, String(next));
      } catch {
        // Ignore storage failures; the toggle still works for this session.
      }
      return next;
    });
  }, []);

  // Keyboard shortcut: "i" for info, ignored while typing.
  useEffect(() => {
    const onKeyDown = (event: KeyboardEvent) => {
      if (event.key !== "i" && event.key !== "I") return;
      if (event.metaKey || event.ctrlKey || event.altKey) return;

      const target = event.target as HTMLElement | null;
      if (
        target &&
        (target.isContentEditable ||
          ["INPUT", "TEXTAREA", "SELECT"].includes(target.tagName))
      ) {
        return;
      }

      toggleMetadata();
    };

    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [toggleMetadata]);

  const value = useMemo(
    () => ({ showMetadata, toggleMetadata }),
    [showMetadata, toggleMetadata],
  );

  return (
    <MetadataContext.Provider value={value}>{children}</MetadataContext.Provider>
  );
}

export function useMetadata() {
  return useContext(MetadataContext);
}
