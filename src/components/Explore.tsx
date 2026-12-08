import React, { useMemo, useState } from "react";
import {
  Download,
  Map as MapIcon,
  RotateCcw,
  Search,
  SlidersHorizontal,
  UploadCloud,
} from "lucide-react";
import type { Area, ExplorePresetFilter, Occupancy } from "@/data/types";
import { HostelCard } from "@/components/HostelCard";
import { HostelMap } from "@/components/Maps";
import { Button, Input, Wordmark } from "@/components/ui";
import {
  hostelAvailableBeds,
  lowestAnnualTotalGhs,
  roomsOfHostel,
} from "@/lib/rules";
import { useStore } from "@/lib/store";

const AREAS: Array<Area | "All"> = ["All", "Tesano", "Alajo", "Abeka", "Lapaz"];
const OCCUPANCIES: Array<{ value: Occupancy | "All"; label: string }> = [
  { value: "All", label: "All rooms" },
  { value: 1, label: "1-in-a-room" },
  { value: 2, label: "2-in-a-room" },
  { value: 3, label: "3-in-a-room" },
  { value: 4, label: "4-in-a-room" },
];

const AREA_CENTERS: Record<Area | "All", { lat: number; lng: number; label: string }> = {
  All: { lat: 5.5967, lng: -0.2236, label: "GCTU Tesano Campus & nearby hostels" },
  Tesano: { lat: 5.5988, lng: -0.2254, label: "Tesano hostels near GCTU" },
  Alajo: { lat: 5.5951, lng: -0.2149, label: "Alajo hostels near GCTU" },
  Abeka: { lat: 5.5924, lng: -0.2332, label: "Abeka hostels near GCTU" },
  Lapaz: { lat: 5.6056, lng: -0.2447, label: "Lapaz hostels near GCTU" },
};

type SortKey = "recommended" | "price_asc" | "walk_asc" | "fresh_desc";

interface ExploreProps {
  presetFilter?: ExplorePresetFilter | null;
  onClearPreset?: () => void;
  onOpenHostel: (hostelId: string) => void;
  onOpenDriveExport?: () => void;
  onToast?: (message: string, tone?: "ok" | "err" | "info") => void;
}

export function Explore({
  presetFilter,
  onClearPreset,
  onOpenHostel,
  onOpenDriveExport,
  onToast,
}: ExploreProps) {
  const { state, actions } = useStore();

  const [query, setQuery] = useState("");
  const [area, setArea] = useState<Area | "All">(presetFilter?.area ?? "All");
  const [occupancy, setOccupancy] = useState<Occupancy | "All">(presetFilter?.occupancy ?? "All");
  const [maxTotalGhs, setMaxTotalGhs] = useState<string>("");
  const [availableOnly, setAvailableOnly] = useState(false);
  const [freshOnly, setFreshOnly] = useState(false);
  const [sortBy, setSortBy] = useState<SortKey>("recommended");
  const [showFilters, setShowFilters] = useState(false);
  const [showMap, setShowMap] = useState(false);

  React.useEffect(() => {
    if (!presetFilter) return;
    if (presetFilter.area) setArea(presetFilter.area);
    if (presetFilter.occupancy) setOccupancy(presetFilter.occupancy);
  }, [presetFilter]);

  const now = Date.now();
  const maxBudgetNum = maxTotalGhs.trim() ? Number(maxTotalGhs) : null;

  const filtered = useMemo(() => {
    const q = query.trim().toLowerCase();
    const sevenDaysMs = 7 * 24 * 60 * 60 * 1000;

    const list = state.hostels.filter((hostel) => {
      if (area !== "All" && hostel.area !== area) return false;
      if (freshOnly && now - hostel.freshnessUpdatedAt > sevenDaysMs) return false;

      const rooms = roomsOfHostel(hostel, state.rooms);
      const matchingRooms = rooms.filter((r) => {
        if (occupancy !== "All" && r.occupancy !== occupancy) return false;
        const total = r.annualRentGhs + r.cautionDepositGhs;
        if (maxBudgetNum !== null && Number.isFinite(maxBudgetNum) && maxBudgetNum > 0) {
          if (total > maxBudgetNum) return false;
        }
        return true;
      });

      if (occupancy !== "All" || (maxBudgetNum !== null && maxBudgetNum > 0)) {
        if (matchingRooms.length === 0) return false;
      }

      if (availableOnly) {
        const beds = hostelAvailableBeds(hostel, state.rooms, state.requests, now);
        if (beds <= 0) return false;
      }

      if (q) {
        const haystack = [
          hostel.name,
          hostel.area,
          hostel.landmark,
          hostel.address,
          hostel.description,
          ...rooms.map((r) => r.label),
          ...rooms.flatMap((r) => r.amenities),
        ]
          .join(" ")
          .toLowerCase();
        if (!haystack.includes(q)) return false;
      }

      return true;
    });

    return list.sort((a, b) => {
      if (sortBy === "price_asc") {
        const pa = lowestAnnualTotalGhs(a, state.rooms) ?? Infinity;
        const pb = lowestAnnualTotalGhs(b, state.rooms) ?? Infinity;
        return pa - pb;
      }
      if (sortBy === "walk_asc") {
        return a.walkMinutesToGctu - b.walkMinutesToGctu;
      }
      if (sortBy === "fresh_desc") {
        return b.freshnessUpdatedAt - a.freshnessUpdatedAt;
      }
      // Recommended: available beds first, then closest to GCTU
      const ba = hostelAvailableBeds(a, state.rooms, state.requests, now) > 0 ? 0 : 1;
      const bb = hostelAvailableBeds(b, state.rooms, state.requests, now) > 0 ? 0 : 1;
      return ba - bb || a.walkMinutesToGctu - b.walkMinutesToGctu;
    });
  }, [
    state.hostels,
    state.rooms,
    state.requests,
    query,
    area,
    occupancy,
    maxBudgetNum,
    availableOnly,
    freshOnly,
    sortBy,
    now,
  ]);

  const hasActiveFilters =
    query.trim() !== "" ||
    area !== "All" ||
    occupancy !== "All" ||
    maxTotalGhs.trim() !== "" ||
    availableOnly ||
    freshOnly;

  function resetAll() {
    setQuery("");
    setArea("All");
    setOccupancy("All");
    setMaxTotalGhs("");
    setAvailableOnly(false);
    setFreshOnly(false);
    setSortBy("recommended");
    onClearPreset?.();
  }

  const mapCenter = AREA_CENTERS[area];

  return (
    <section className="space-y-5">
      {/* Header */}
      <header className="flex flex-wrap items-end justify-between gap-4 border-b border-stone-200/80 pb-4">
        <div>
          <Wordmark />
          <p className="mt-0.5 text-sm italic text-stone-600">Staying your way...</p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          {onOpenDriveExport && (
            <button
              type="button"
              onClick={onOpenDriveExport}
              className="inline-flex min-h-[44px] items-center gap-2 rounded-xl bg-brand px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 text-white transition-colors hover:bg-blue-700 cursor-pointer"
            >
              <UploadCloud className="h-4 w-4" />
              <span>Save to Drive</span>
            </button>
          )}
          <a
            href="/Dwellr.v4.zip"
            download="Dwellr.v4.zip"
            className="inline-flex min-h-[44px] items-center gap-2 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 text-stone-700 transition-colors hover:bg-stone-50"
          >
            <Download className="h-4 w-4 text-brand" />
            <span>Dwellr.v4.zip</span>
          </a>
          <button
            type="button"
            onClick={() => setShowMap((v) => !v)}
            aria-expanded={showMap}
            className={`inline-flex min-h-[44px] items-center gap-2 rounded-xl border px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 transition-colors ${
              showMap
                ? "border-brand bg-blue-50 text-brand"
                : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
            }`}
          >
            <MapIcon className="h-4 w-4" />
            <span>{showMap ? "Hide map" : "Campus map"}</span>
          </button>
        </div>
      </header>

      <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-stone-600">
        <span>GCTU Tesano off-campus hostels · Annual GH₵ rates · No agent fees</span>
        <span className="font-medium text-stone-800 tabular-nums">
          {filtered.length} {filtered.length === 1 ? "hostel" : "hostels"} shown
        </span>
      </div>

      {showMap && (
        <HostelMap
          lat={mapCenter.lat}
          lng={mapCenter.lng}
          label={mapCenter.label}
          heightClass="h-56"
        />
      )}

      {/* Search & Filters */}
      <div className="space-y-3 rounded-2xl border border-stone-200/90 bg-white p-3.5 sm:p-4">
        <div className="flex flex-col gap-2.5 sm:flex-row">
          <div className="relative flex-1">
            <Search className="pointer-events-none absolute top-1/2 left-3.5 h-4 w-4 -translate-y-1/2 text-stone-400" />
            <Input
              type="search"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="Search Tesano, Alajo, 2-in-a-room, study desk..."
              aria-label="Search hostels"
              className="pl-10"
            />
          </div>

          <div className="flex items-center gap-2">
            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              aria-label="Sort hostels"
              className="min-h-[44px] flex-1 rounded-xl border border-stone-200 bg-white px-3 text-xs font-medium text-stone-800 sm:flex-none"
            >
              <option value="recommended">Sort: Recommended</option>
              <option value="price_asc">Price: Low to High</option>
              <option value="walk_asc">Closest to GCTU</option>
              <option value="fresh_desc">Recently updated</option>
            </select>

            <button
              type="button"
              onClick={() => setShowFilters((v) => !v)}
              aria-expanded={showFilters}
              className={`inline-flex min-h-[44px] items-center gap-1.5 rounded-xl border px-3.5 text-xs font-medium transition-colors ${
                showFilters
                  ? "border-brand bg-blue-50 text-brand"
                  : "border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
              }`}
            >
              <SlidersHorizontal className="h-4 w-4" />
              <span>Filters</span>
            </button>
          </div>
        </div>

        {/* Area segmented row */}
        <div className="flex flex-wrap items-center gap-1.5" role="group" aria-label="Filter by area">
          {AREAS.map((item) => {
            const active = area === item;
            return (
              <button
                key={item}
                type="button"
                onClick={() => setArea(item)}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? "bg-brand text-white"
                    : "bg-stone-100 text-stone-700 hover:bg-stone-200/70"
                }`}
              >
                {item === "All" ? "All areas" : item}
              </button>
            );
          })}
        </div>

        {/* Occupancy quick row (always accessible, includes 2-in-a-room) */}
        <div
          className="flex flex-wrap items-center gap-1.5"
          role="group"
          aria-label="Filter by room occupancy"
        >
          {OCCUPANCIES.map((occ) => {
            const active = occupancy === occ.value;
            return (
              <button
                key={String(occ.value)}
                type="button"
                onClick={() => setOccupancy(occ.value)}
                className={`min-h-[38px] rounded-lg px-3 py-1.5 text-xs font-medium whitespace-nowrap transition-colors ${
                  active
                    ? "bg-stone-900 text-white"
                    : "border border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
                }`}
              >
                {occ.label}
              </button>
            );
          })}
        </div>

        {showFilters && (
          <div className="grid gap-3 border-t border-stone-100 pt-3 sm:grid-cols-3">
            <label className="block space-y-1">
              <span className="text-xs font-medium text-stone-700">Max annual total (GH₵)</span>
              <div className="flex items-center gap-1.5">
                <Input
                  type="number"
                  min={1000}
                  step={100}
                  value={maxTotalGhs}
                  onChange={(e) => setMaxTotalGhs(e.target.value)}
                  placeholder="e.g. 5000"
                  className="font-mono tabular-nums"
                />
              </div>
              <div className="flex flex-wrap gap-1 pt-1">
                {[3500, 5000, 7000].map((cap) => (
                  <button
                    key={cap}
                    type="button"
                    onClick={() => setMaxTotalGhs(String(cap))}
                    className="rounded-md bg-stone-100 px-2 py-1 text-[11px] font-medium text-stone-700 tabular-nums hover:bg-stone-200"
                  >
                    ≤ GH₵ {cap.toLocaleString()}
                  </button>
                ))}
              </div>
            </label>

            <div className="flex flex-col justify-center gap-2 sm:col-span-2">
              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2.5 text-sm text-stone-800">
                <input
                  type="checkbox"
                  checked={availableOnly}
                  onChange={(e) => setAvailableOnly(e.target.checked)}
                  className="h-4 w-4 rounded border-stone-300 accent-brand"
                />
                <span>Only show hostels with open beds right now</span>
              </label>
              <label className="inline-flex min-h-[40px] cursor-pointer items-center gap-2.5 text-sm text-stone-800">
                <input
                  type="checkbox"
                  checked={freshOnly}
                  onChange={(e) => setFreshOnly(e.target.checked)}
                  className="h-4 w-4 rounded border-stone-300 accent-brand"
                />
                <span>Fresh listings only (updated within 7 days)</span>
              </label>
            </div>
          </div>
        )}

        {hasActiveFilters && (
          <div className="flex items-center justify-end border-t border-stone-100 pt-2">
            <button
              type="button"
              onClick={resetAll}
              className="inline-flex min-h-[36px] items-center gap-1.5 text-xs font-medium text-brand hover:underline"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset filters</span>
            </button>
          </div>
        )}
      </div>

      {/* Results grid */}
      {filtered.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white px-6 py-12 text-center">
          <h2 className="font-display text-lg font-bold text-stone-900">
            No hostels match those filters
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-stone-600">
            Try raising your annual GH₵ budget or widening your area filter around Tesano, Alajo,
            Abeka, and Lapaz.
          </p>
          <div className="mt-5 flex justify-center">
            <Button variant="primary" onClick={resetAll}>
              Show all hostels
            </Button>
          </div>
        </div>
      ) : (
        <div className="grid grid-cols-1 items-start gap-5 md:grid-cols-2 lg:grid-cols-3">
          {filtered.map((hostel) => (
            <HostelCard
              key={hostel.id}
              hostel={hostel}
              rooms={state.rooms}
              requests={state.requests}
              reviews={state.reviews}
              saved={state.savedIds.includes(hostel.id)}
              onToggleSave={actions.toggleSaved}
              onOpen={onOpenHostel}
              onReviewPosted={() => onToast?.("Thanks! Your review has been posted.", "ok")}
            />
          ))}
        </div>
      )}
    </section>
  );
}
