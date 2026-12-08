import React, { useState } from "react";
import {
  Bookmark,
  ChevronDown,
  ChevronUp,
  Clock,
  MapPin,
  MessageSquare,
  ShieldCheck,
  Star,
} from "lucide-react";
import type { Hostel, Request, Review, RoomOffer } from "@/data/types";
import { ReviewsSection, reviewStats } from "@/components/ReviewsSection";
import { Button } from "@/components/ui";
import { useHostelGallery } from "@/lib/photos";
import {
  formatGhs,
  freshnessLabel,
  hostelAvailableBeds,
  lowestAnnualTotalGhs,
  occupancyLabel,
  roomsOfHostel,
} from "@/lib/rules";

interface HostelCardProps {
  hostel: Hostel;
  rooms: RoomOffer[];
  requests: Request[];
  reviews?: Review[];
  saved: boolean;
  onToggleSave: (hostelId: string) => void;
  onOpen: (hostelId: string) => void;
  onReviewPosted?: () => void;
}

export function HostelCard({
  hostel,
  rooms,
  requests,
  reviews = [],
  saved,
  onToggleSave,
  onOpen,
  onReviewPosted,
}: HostelCardProps) {
  const [reviewsOpen, setReviewsOpen] = useState(false);
  const gallery = useHostelGallery(hostel);
  const cover = gallery[0]?.previewSrc;
  const hostelRooms = roomsOfHostel(hostel, rooms);
  const lowestTotal = lowestAnnualTotalGhs(hostel, rooms);
  const bedsOpen = hostelAvailableBeds(hostel, rooms, requests);
  const occupancies = Array.from(new Set(hostelRooms.map((r) => r.occupancy))).sort();
  const hostelReviews = reviews.filter((r) => r.hostelId === hostel.id);
  const { avg, count } = reviewStats(hostelReviews);

  return (
    <article className="group flex flex-col overflow-hidden rounded-2xl border border-stone-200/90 bg-white transition-transform duration-150 hover:-translate-y-0.5">
      <div className="relative aspect-[4/3] w-full overflow-hidden bg-stone-100">
        {cover ? (
          <img
            src={cover}
            alt={`${hostel.name} in ${hostel.area}`}
            referrerPolicy="no-referrer"
            onClick={() => onOpen(hostel.id)}
            className="h-full w-full cursor-pointer object-cover transition-transform duration-200 group-hover:scale-[1.02]"
          />
        ) : (
          <button
            type="button"
            onClick={() => onOpen(hostel.id)}
            className="flex h-full w-full flex-col items-center justify-center gap-2 bg-stone-100 text-stone-500"
          >
            <MapPin className="h-6 w-6 text-brand" />
            <span className="text-xs font-medium">{hostel.name}</span>
          </button>
        )}

        <button
          type="button"
          onClick={() => onToggleSave(hostel.id)}
          aria-label={saved ? `Remove ${hostel.name} from saved` : `Save ${hostel.name}`}
          aria-pressed={saved}
          className="absolute top-3 right-3 inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-full bg-white/95 text-stone-800 shadow-sm backdrop-blur-sm transition-colors hover:bg-white"
        >
          <Bookmark
            className={`h-5 w-5 ${saved ? "fill-brand text-brand" : "text-stone-700"}`}
          />
        </button>
      </div>

      <div className="flex flex-1 flex-col justify-between gap-3 p-4">
        <div className="space-y-1.5">
          <div className="flex flex-wrap items-center gap-1.5 text-xs text-stone-500">
            <span className="font-medium text-stone-700">{hostel.area}</span>
            <span aria-hidden="true">·</span>
            <span className="tabular-nums">{hostel.walkMinutesToGctu} min walk to GCTU</span>
            <span aria-hidden="true">·</span>
            <span>{freshnessLabel(hostel.freshnessUpdatedAt)}</span>
          </div>

          <h3 className="font-display text-lg font-bold leading-snug text-stone-900">
            <button
              type="button"
              onClick={() => onOpen(hostel.id)}
              className="text-left hover:text-brand"
            >
              {hostel.name}
            </button>
          </h3>

          <p className="line-clamp-1 text-xs text-stone-500">{hostel.landmark}</p>

          <p className="text-xs text-stone-600">
            {occupancies.length > 0
              ? occupancies.map((o) => occupancyLabel(o)).join(" · ")
              : "Rooms pending"}
          </p>
        </div>

        <div className="flex items-end justify-between gap-3 border-t border-stone-100 pt-3">
          <div>
            <div className="text-[11px] font-medium text-stone-500">Academic year total</div>
            <div className="font-display text-lg font-bold text-stone-900 tabular-nums">
              {lowestTotal !== null ? `From ${formatGhs(lowestTotal)}` : "Ask manager"}
            </div>
            <div className="mt-0.5 flex items-center gap-1 text-[11px] font-medium text-stone-500">
              {hostel.verified && <ShieldCheck className="h-3.5 w-3.5 text-ok" />}
              <span>No agent fee</span>
            </div>
          </div>

          <div className="flex flex-col items-end gap-1.5">
            <span
              className={`inline-flex items-center gap-1 text-xs font-semibold tabular-nums ${
                bedsOpen > 0 ? "text-ok" : "text-stone-500"
              }`}
            >
              <Clock className="h-3.5 w-3.5" />
              {bedsOpen > 0 ? `${bedsOpen} beds open` : "Waitlist"}
            </span>
            <Button size="sm" variant="primary" onClick={() => onOpen(hostel.id)}>
              View rooms
            </Button>
          </div>
        </div>

        {/* Customer reviews toggle & inline section */}
        <div className="border-t border-stone-100 pt-2.5">
          <button
            type="button"
            onClick={() => setReviewsOpen((v) => !v)}
            aria-expanded={reviewsOpen}
            aria-label={`Toggle student reviews for ${hostel.name}`}
            className="flex min-h-[38px] w-full items-center justify-between gap-2 rounded-xl px-2 py-1.5 text-xs font-medium text-stone-700 transition-colors hover:bg-stone-50"
          >
            <span className="inline-flex items-center gap-1.5 tabular-nums">
              <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
              <span className="font-semibold text-stone-900">
                {count > 0 ? avg.toFixed(1) : "New"}
              </span>
              <span className="text-stone-400" aria-hidden="true">
                ·
              </span>
              <MessageSquare className="h-3.5 w-3.5 text-brand" />
              <span>
                {count} {count === 1 ? "review" : "reviews"}
              </span>
            </span>
            <span className="inline-flex items-center gap-1 text-brand">
              <span>{reviewsOpen ? "Hide" : "Read & review"}</span>
              {reviewsOpen ? (
                <ChevronUp className="h-3.5 w-3.5" />
              ) : (
                <ChevronDown className="h-3.5 w-3.5" />
              )}
            </span>
          </button>

          {reviewsOpen && (
            <div className="mt-3 border-t border-stone-100 pt-3">
              <ReviewsSection
                hostelId={hostel.id}
                hostelName={hostel.name}
                rooms={hostelRooms}
                compact
                onReviewSubmitted={onReviewPosted}
              />
            </div>
          )}
        </div>
      </div>
    </article>
  );
}
