import React, { useState } from "react";
import { MessageSquarePlus, Star } from "lucide-react";
import type { Review, RoomOffer } from "@/data/types";
import { Button, Input } from "@/components/ui";
import { useStore } from "@/lib/store";

interface ReviewsSectionProps {
  hostelId: string;
  hostelName: string;
  rooms: RoomOffer[];
  compact?: boolean;
  onReviewSubmitted?: (review: Review) => void;
}

export function reviewStats(reviews: Review[]) {
  if (reviews.length === 0) return { avg: 0, count: 0 };
  const sum = reviews.reduce((acc, r) => acc + r.rating, 0);
  return {
    avg: Math.round((sum / reviews.length) * 10) / 10,
    count: reviews.length,
  };
}

function formatReviewDate(ts: number): string {
  const days = Math.max(0, Math.floor((Date.now() - ts) / (24 * 60 * 60 * 1000)));
  if (days === 0) return "Today";
  if (days === 1) return "Yesterday";
  if (days < 7) return `${days}d ago`;
  return new Date(ts).toLocaleDateString("en-GH", {
    month: "short",
    day: "numeric",
  });
}

export function ReviewsSection({
  hostelId,
  hostelName,
  rooms,
  compact = false,
  onReviewSubmitted,
}: ReviewsSectionProps) {
  const { state, actions } = useStore();
  const reviews = (state.reviews ?? [])
    .filter((r) => r.hostelId === hostelId)
    .sort((a, b) => b.createdAt - a.createdAt);

  const { avg, count } = reviewStats(reviews);

  const [showForm, setShowForm] = useState(false);
  const [authorName, setAuthorName] = useState("");
  const [roomType, setRoomType] = useState(rooms[0]?.label ?? "");
  const [rating, setRating] = useState<1 | 2 | 3 | 4 | 5>(5);
  const [comment, setComment] = useState("");
  const [error, setError] = useState("");

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!authorName.trim()) {
      setError("Please enter your name.");
      return;
    }
    if (comment.trim().length < 8) {
      setError("Please share at least a short sentence about your stay or visit.");
      return;
    }

    setError("");
    const created = actions.addReview({
      hostelId,
      authorName,
      roomType,
      rating,
      comment,
    });
    setAuthorName("");
    setComment("");
    setRating(5);
    setShowForm(false);
    onReviewSubmitted?.(created);
  }

  return (
    <div className="space-y-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div className="flex items-center gap-2">
          <h4 className="font-display text-sm font-bold text-stone-900">
            Student reviews
          </h4>
          <span className="inline-flex items-center gap-1 text-xs font-medium text-stone-600 tabular-nums">
            <Star className="h-3.5 w-3.5 fill-amber-500 text-amber-500" />
            {count > 0 ? `${avg.toFixed(1)} (${count})` : "No reviews yet"}
          </span>
        </div>

        <button
          type="button"
          onClick={() => setShowForm((v) => !v)}
          className="inline-flex min-h-[36px] items-center gap-1.5 rounded-lg border border-stone-200 bg-white px-2.5 py-1 text-xs font-medium text-brand hover:bg-stone-50"
        >
          <MessageSquarePlus className="h-3.5 w-3.5" />
          <span>{showForm ? "Cancel" : "Write review"}</span>
        </button>
      </div>

      {showForm && (
        <form
          onSubmit={handleSubmit}
          className="space-y-3 rounded-xl border border-stone-200 bg-stone-50/80 p-3.5"
        >
          <div className="text-xs font-semibold text-stone-800">
            Share your view on {hostelName}
          </div>

          <div className="flex items-center gap-1" role="group" aria-label="Select star rating">
            {([1, 2, 3, 4, 5] as const).map((star) => (
              <button
                key={star}
                type="button"
                onClick={() => setRating(star)}
                aria-label={`Rate ${star} out of 5 stars`}
                aria-pressed={rating === star}
                className="inline-flex h-9 w-9 items-center justify-center rounded-lg hover:bg-white"
              >
                <Star
                  className={`h-5 w-5 ${
                    star <= rating
                      ? "fill-amber-500 text-amber-500"
                      : "text-stone-300"
                  }`}
                />
              </button>
            ))}
            <span className="ml-1.5 text-xs font-medium text-stone-600 tabular-nums">
              {rating}/5
            </span>
          </div>

          <div className={`grid gap-2.5 ${compact ? "grid-cols-1" : "sm:grid-cols-2"}`}>
            <label className="block space-y-1">
              <span className="text-[11px] font-medium text-stone-700">Your name *</span>
              <Input
                value={authorName}
                onChange={(e) => setAuthorName(e.target.value)}
                placeholder="e.g. Kwesi Boateng"
                className="min-h-[40px]"
                required
              />
            </label>

            {rooms.length > 0 && (
              <label className="block space-y-1">
                <span className="text-[11px] font-medium text-stone-700">
                  Room stayed in (optional)
                </span>
                <select
                  value={roomType}
                  onChange={(e) => setRoomType(e.target.value)}
                  className="min-h-[40px] w-full rounded-xl border border-stone-200 bg-white px-3 text-xs text-stone-900"
                >
                  <option value="">General / visited</option>
                  {rooms.map((rm) => (
                    <option key={rm.id} value={rm.label}>
                      {rm.label}
                    </option>
                  ))}
                </select>
              </label>
            )}
          </div>

          <label className="block space-y-1">
            <span className="text-[11px] font-medium text-stone-700">Your review *</span>
            <textarea
              rows={compact ? 2 : 3}
              value={comment}
              onChange={(e) => {
                setComment(e.target.value);
                if (error) setError("");
              }}
              placeholder="Water reliability, noise level, walk to GCTU, security..."
              className="w-full rounded-xl border border-stone-200 bg-white px-3 py-2 text-xs text-stone-900 placeholder:text-stone-400 focus:border-brand focus:outline-none"
              required
            />
          </label>

          {error && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {error}
            </p>
          )}

          <div className="flex justify-end">
            <Button type="submit" size="sm" variant="primary">
              Post review
            </Button>
          </div>
        </form>
      )}

      {reviews.length === 0 ? (
        <p className="text-xs text-stone-500">
          Be the first GCTU student to share a review for {hostelName}.
        </p>
      ) : (
        <div className="divide-y divide-stone-100">
          {reviews.map((rev) => (
            <div key={rev.id} className="space-y-1 py-2.5 first:pt-0 last:pb-0">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="flex flex-wrap items-center gap-1.5 text-xs">
                  <span className="font-semibold text-stone-900">{rev.authorName}</span>
                  {rev.roomType && (
                    <>
                      <span aria-hidden="true" className="text-stone-300">
                        ·
                      </span>
                      <span className="text-stone-500">{rev.roomType}</span>
                    </>
                  )}
                </div>

                <div className="flex items-center gap-1.5 text-[11px] text-stone-500 tabular-nums">
                  <span
                    className="inline-flex items-center gap-0.5 font-semibold text-stone-800"
                    aria-label={`${rev.rating} out of 5 stars`}
                  >
                    <Star className="h-3 w-3 fill-amber-500 text-amber-500" />
                    {rev.rating}
                  </span>
                  <span aria-hidden="true">·</span>
                  <span>{formatReviewDate(rev.createdAt)}</span>
                </div>
              </div>
              <p className="text-xs leading-relaxed text-stone-700">{rev.comment}</p>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
