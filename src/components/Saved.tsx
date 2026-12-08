import React from "react";
import { Bookmark } from "lucide-react";
import { HostelCard } from "@/components/HostelCard";
import { Button } from "@/components/ui";
import { useStore } from "@/lib/store";

interface SavedProps {
  onOpenHostel: (hostelId: string) => void;
  onGoExplore: () => void;
}

export function Saved({ onOpenHostel, onGoExplore }: SavedProps) {
  const { state, actions } = useStore();
  const savedHostels = state.hostels.filter((h) => state.savedIds.includes(h.id));

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-stone-200/80 pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-stone-900">Saved hostels</h1>
          <p className="text-sm text-stone-600">
            Compare your shortlist before requesting a 48-hour bed hold.
          </p>
        </div>
        <span className="text-xs font-medium text-stone-600 tabular-nums">
          {savedHostels.length} saved
        </span>
      </header>

      {savedHostels.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white px-6 py-12 text-center">
          <div className="mx-auto flex h-12 w-12 items-center justify-center rounded-2xl bg-stone-100 text-stone-500">
            <Bookmark className="h-6 w-6" />
          </div>
          <h2 className="font-display mt-4 text-lg font-bold text-stone-900">
            No saved hostels yet
          </h2>
          <p className="mx-auto mt-1 max-w-sm text-sm text-stone-600">
            Tap the bookmark icon on any hostel around Tesano, Alajo, Abeka, or Lapaz to keep it
            in your shortlist.
          </p>
          <div className="mt-5 flex justify-center">
            <Button variant="primary" onClick={onGoExplore}>
              Browse hostels
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2 lg:grid-cols-3">
          {savedHostels.map((hostel) => (
            <HostelCard
              key={hostel.id}
              hostel={hostel}
              rooms={state.rooms}
              requests={state.requests}
              reviews={state.reviews}
              saved={true}
              onToggleSave={actions.toggleSaved}
              onOpen={onOpenHostel}
            />
          ))}
        </div>
      )}
    </section>
  );
}
