"use client";

import { Presentation, X } from "lucide-react";
import { usePathname } from "next/navigation";
import { useState, useSyncExternalStore, type ReactNode } from "react";
import { games } from "@/data/games";
import { getRainContent } from "@/data/rainContent";
import GameSidebar from "./GameSidebar";

const displayKey = "mata-hub:classroom-display";
const displayContentClasses = [
  "[&_[role=status]]:text-base lg:[&_[role=status]]:text-lg",
  "lg:[&_:is(p,li,label,summary).text-sm]:text-base",
  "lg:[&_.icon-button]:min-h-12 lg:[&_.decision-button]:min-h-18",
  "lg:[&_:is(.icon-button,.decision-button)]:text-lg",
].join(" ");

// Read the tab's initial preference after hydration. Live changes belong to HubShell.
function subscribeToInitialDisplay() {
  return () => {};
}

function readInitialDisplay() {
  try {
    return window.sessionStorage.getItem(displayKey) === "on";
  } catch {
    return false;
  }
}

export default function HubShell({ children }: { children: ReactNode }) {
  const pathname = usePathname();
  const savedDisplay = useSyncExternalStore(
    subscribeToInitialDisplay,
    readInitialDisplay,
    () => null,
  );
  const [displayChoice, setDisplayChoice] = useState<boolean>();
  const classroomDisplay = displayChoice ?? savedDisplay ?? false;
  const activeView =
    games.find((game) => pathname === `/games/${game.slug}`)?.id ?? "home";

  function toggleDisplay() {
    const nextDisplay = !classroomDisplay;
    setDisplayChoice(nextDisplay);
    try {
      if (nextDisplay) window.sessionStorage.setItem(displayKey, "on");
      else window.sessionStorage.removeItem(displayKey);
    } catch {
      // Presentation still works for the current page session without storage.
    }
  }

  return (
    <div
      className={`relative grid min-h-screen content-start gap-5 overflow-clip p-3.5 lg:p-5 ${
        classroomDisplay ? "grid-cols-1 bg-canvas [&>aside]:hidden" : "lg:grid-cols-[292px_minmax(0,1fr)]"
      }`}
    >
      {!classroomDisplay && (
        <div
          className="matrix-rain"
          aria-hidden="true"
          data-rain={getRainContent(activeView)}
        />
      )}
      <GameSidebar />
      <div className="relative z-10 flex min-w-0 flex-col gap-3">
        <div className="flex justify-end">
          <button
            type="button"
            className={`icon-button disabled:opacity-60 ${
              classroomDisplay ? "border-accent/60 bg-accent/10 text-base text-foreground" : ""
            }`}
            disabled={savedDisplay === null}
            onClick={toggleDisplay}
          >
            {classroomDisplay ? (
              <X size={18} aria-hidden="true" />
            ) : (
              <Presentation size={18} aria-hidden="true" />
            )}
            {classroomDisplay ? "Exit classroom display" : "Classroom display"}
          </button>
        </div>
        <main
          id="main-content"
          tabIndex={-1}
          className={`relative flex min-w-0 flex-col ${classroomDisplay ? displayContentClasses : ""}`}
        >
          {children}
        </main>
      </div>
    </div>
  );
}
