import React, { useEffect, useState } from "react";
import {
  Bookmark,
  Check,
  ChevronLeft,
  ChevronRight,
  MapPin,
  Phone,
  ShieldCheck,
  X,
} from "lucide-react";
import type { Hostel } from "@/data/types";
import { HostelMap } from "@/components/Maps";
import { ReviewsSection } from "@/components/ReviewsSection";
import { Button, Input, StatusBadge } from "@/components/ui";
import { useHostelGallery } from "@/lib/photos";
import {
  effectiveAvailableBeds,
  formatGhs,
  freshnessLabel,
  occupancyLabel,
  roomsOfHostel,
  roomTotalGhs,
} from "@/lib/rules";
import { useStore } from "@/lib/store";

interface HostelDetailProps {
  hostel: Hostel;
  onClose: () => void;
  onRequestCreated: () => void;
  onToast: (message: string, tone?: "ok" | "err" | "info") => void;
}

export function HostelDetail({
  hostel,
  onClose,
  onRequestCreated,
  onToast,
}: HostelDetailProps) {
  const { state, actions } = useStore();
  const rooms = roomsOfHostel(hostel, state.rooms);
  const gallery = useHostelGallery(hostel);
  const saved = state.savedIds.includes(hostel.id);

  const [photoIndex, setPhotoIndex] = useState(0);
  const [selectedRoomId, setSelectedRoomId] = useState<string>(rooms[0]?.id ?? "");

  const [studentName, setStudentName] = useState("");
  const [studentPhone, setStudentPhone] = useState("");
  const [studentEmail, setStudentEmail] = useState("");
  const [gctuId, setGctuId] = useState("");
  const [moveInNote, setMoveInNote] = useState("");
  const [formError, setFormError] = useState("");

  useEffect(() => {
    setPhotoIndex(0);
    setSelectedRoomId(rooms[0]?.id ?? "");
    setFormError("");
  }, [hostel.id]);

  useEffect(() => {
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key === "Escape") onClose();
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [onClose]);

  const selectedRoom = rooms.find((r) => r.id === selectedRoomId) ?? rooms[0];
  const selectedAvailability = selectedRoom
    ? effectiveAvailableBeds(selectedRoom, state.requests)
    : null;

  function handleBookingSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!selectedRoom) {
      setFormError("Please select a room option first.");
      return;
    }
    if (!studentName.trim()) {
      setFormError("Enter your full name.");
      return;
    }
    if (studentPhone.trim().length < 9) {
      setFormError("Enter a valid Ghana mobile number (e.g. 024 123 4567).");
      return;
    }
    if (!studentEmail.includes("@")) {
      setFormError("Enter a valid email address for your booking receipt.");
      return;
    }

    setFormError("");
    const req = actions.createRequest({
      hostelId: hostel.id,
      roomId: selectedRoom.id,
      studentName,
      studentPhone,
      studentEmail,
      gctuId,
      moveInNote,
    });
    onToast(`Booking request ${req.reference} sent to manager`, "ok");
    onClose();
    onRequestCreated();
  }

  const currentPhoto = gallery[photoIndex] ?? gallery[0];

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label={`${hostel.name} details and booking`}
      className="fixed inset-0 z-40 flex items-end justify-center bg-black/50 backdrop-blur-xs sm:items-center sm:p-4"
    >
      <div className="relative flex max-h-[94dvh] w-full max-w-3xl flex-col overflow-hidden rounded-t-3xl bg-cream shadow-2xl sm:rounded-3xl">
        {/* Sticky modal header */}
        <div className="flex items-center justify-between gap-3 border-b border-stone-200 bg-white px-4 py-3 sm:px-6">
          <div className="min-w-0">
            <h2 className="font-display truncate text-lg font-bold text-stone-900">
              {hostel.name}
            </h2>
            <p className="truncate text-xs text-stone-500">
              {hostel.area} · {hostel.walkMinutesToGctu} min walk to GCTU ·{" "}
              {freshnessLabel(hostel.freshnessUpdatedAt)}
            </p>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => actions.toggleSaved(hostel.id)}
              aria-label={saved ? `Remove ${hostel.name} from saved` : `Save ${hostel.name}`}
              aria-pressed={saved}
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
            >
              <Bookmark className={`h-5 w-5 ${saved ? "fill-brand text-brand" : ""}`} />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Close hostel details"
              className="inline-flex min-h-[44px] min-w-[44px] items-center justify-center rounded-xl border border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
            >
              <X className="h-5 w-5" />
            </button>
          </div>
        </div>

        {/* Scrollable body */}
        <div className="flex-1 space-y-6 overflow-y-auto p-4 sm:p-6">
          {/* Gallery */}
          {currentPhoto && (
            <div className="space-y-2.5">
              <div className="relative aspect-[16/10] overflow-hidden rounded-2xl border border-stone-200 bg-stone-100">
                <img
                  src={currentPhoto.src}
                  alt={`${hostel.name} photo ${photoIndex + 1}`}
                  referrerPolicy="no-referrer"
                  className="h-full w-full object-cover"
                />
                {gallery.length > 1 && (
                  <>
                    <button
                      type="button"
                      onClick={() =>
                        setPhotoIndex((i) => (i - 1 + gallery.length) % gallery.length)
                      }
                      aria-label="Previous photo"
                      className="absolute top-1/2 left-3 inline-flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-stone-800 shadow"
                    >
                      <ChevronLeft className="h-5 w-5" />
                    </button>
                    <button
                      type="button"
                      onClick={() => setPhotoIndex((i) => (i + 1) % gallery.length)}
                      aria-label="Next photo"
                      className="absolute top-1/2 right-3 inline-flex min-h-[44px] min-w-[44px] -translate-y-1/2 items-center justify-center rounded-full bg-white/90 text-stone-800 shadow"
                    >
                      <ChevronRight className="h-5 w-5" />
                    </button>
                  </>
                )}
              </div>

              {gallery.length > 1 && (
                <div className="flex gap-2 overflow-x-auto pb-1">
                  {gallery.map((g, idx) => (
                    <button
                      key={g.id}
                      type="button"
                      onClick={() => setPhotoIndex(idx)}
                      aria-label={`Select photo ${idx + 1}`}
                      className={`h-14 w-20 shrink-0 overflow-hidden rounded-xl border-2 transition-opacity ${
                        idx === photoIndex ? "border-brand opacity-100" : "border-transparent opacity-70"
                      }`}
                    >
                      <img
                        src={g.previewSrc}
                        alt=""
                        referrerPolicy="no-referrer"
                        className="h-full w-full object-cover"
                      />
                    </button>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* Overview & Transparent promise */}
          <div className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3">
            <div className="flex flex-wrap items-center gap-2">
              {hostel.verified && (
                <StatusBadge
                  tone="ok"
                  icon={<ShieldCheck className="h-3.5 w-3.5" />}
                  label="Verified hostel"
                />
              )}
              <StatusBadge
                tone="brand"
                icon={<MapPin className="h-3.5 w-3.5" />}
                label={`${hostel.walkMinutesToGctu} min walk to GCTU`}
              />
            </div>

            <p className="text-sm leading-relaxed text-stone-700">{hostel.description}</p>

            <div className="grid gap-4 border-t border-stone-100 pt-3 sm:grid-cols-2">
              <div>
                <h3 className="text-xs font-semibold text-stone-900">Utilities & facilities</h3>
                <ul className="mt-1.5 space-y-1 text-xs text-stone-600">
                  {hostel.utilitiesIncluded.map((u) => (
                    <li key={u} className="flex items-start gap-1.5">
                      <Check className="mt-0.5 h-3.5 w-3.5 shrink-0 text-ok" />
                      <span>{u}</span>
                    </li>
                  ))}
                </ul>
              </div>
              <div>
                <h3 className="text-xs font-semibold text-stone-900">House rules & fees</h3>
                <ul className="mt-1.5 space-y-1 text-xs text-stone-600">
                  {hostel.rules.map((r) => (
                    <li key={r} className="flex items-start gap-1.5">
                      <span className="mt-1.5 h-1.5 w-1.5 shrink-0 rounded-full bg-stone-400" />
                      <span>{r}</span>
                    </li>
                  ))}
                </ul>
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3 text-xs text-stone-600">
              <span>
                Hostel Manager: <strong className="text-stone-900">{hostel.managerName}</strong>
              </span>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-stone-800">
                <Phone className="h-3.5 w-3.5 text-brand" />
                {hostel.managerPhone}
              </span>
            </div>
          </div>

          {/* Room options */}
          <div className="space-y-3">
            <h3 className="font-display text-base font-bold text-stone-900">
              Choose a room option (per academic year)
            </h3>
            <div className="space-y-2.5">
              {rooms.map((room) => {
                const { availableNow, heldBeds } = effectiveAvailableBeds(room, state.requests);
                const total = roomTotalGhs(room);
                const selected = selectedRoom?.id === room.id;

                return (
                  <button
                    key={room.id}
                    type="button"
                    onClick={() => setSelectedRoomId(room.id)}
                    className={`w-full rounded-2xl border p-4 text-left transition-colors ${
                      selected
                        ? "border-brand bg-blue-50/40"
                        : "border-stone-200 bg-white hover:border-stone-300"
                    }`}
                  >
                    <div className="flex flex-wrap items-start justify-between gap-3">
                      <div className="space-y-1">
                        <div className="flex flex-wrap items-center gap-2">
                          <span className="font-display text-base font-bold text-stone-900">
                            {room.label}
                          </span>
                          <span className="text-xs font-medium text-stone-500">
                            {occupancyLabel(room.occupancy)} · {room.genderPolicy}
                            {room.ensuite ? " · En-suite" : " · Shared bath"}
                          </span>
                        </div>
                        <p className="text-xs text-stone-600">{room.amenities.join(" · ")}</p>
                        <div className="text-xs font-medium tabular-nums">
                          <span className={availableNow > 0 ? "text-ok" : "text-stone-500"}>
                            {availableNow} of {room.totalBeds} beds open
                          </span>
                          {heldBeds > 0 && (
                            <span className="text-stone-500">
                              {" "}
                              ({heldBeds} on 48h booking hold)
                            </span>
                          )}
                        </div>
                      </div>

                      <div className="text-right tabular-nums">
                        <div className="font-display text-lg font-bold text-stone-900">
                          {formatGhs(total)}
                        </div>
                        <div className="text-[11px] text-stone-500">
                          Rent {formatGhs(room.annualRentGhs)}
                          {room.cautionDepositGhs > 0
                            ? ` + ${formatGhs(room.cautionDepositGhs)} deposit`
                            : " · No deposit"}
                        </div>
                      </div>
                    </div>
                  </button>
                );
              })}
            </div>
          </div>

          {/* Transparent Pricing + Booking Request Form */}
          {selectedRoom && (
            <form
              onSubmit={handleBookingSubmit}
              className="space-y-4 rounded-2xl border border-stone-200 bg-white p-4 sm:p-5"
            >
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-stone-100 pb-3">
                <div>
                  <h3 className="font-display text-base font-bold text-stone-900">
                    Request a bed hold
                  </h3>
                  <p className="text-xs text-stone-500">
                    No payment yet. Once the manager confirms, your bed is held for 48 hours.
                  </p>
                </div>
                <div className="text-right tabular-nums">
                  <div className="text-xs text-stone-500">Total if confirmed</div>
                  <div className="font-display text-lg font-bold text-brand">
                    {formatGhs(roomTotalGhs(selectedRoom))}
                  </div>
                </div>
              </div>

              <div className="rounded-xl bg-stone-50 p-3 text-xs text-stone-700 space-y-1 tabular-nums">
                <div className="flex justify-between">
                  <span>Annual room rent ({selectedRoom.label})</span>
                  <span className="font-medium">{formatGhs(selectedRoom.annualRentGhs)}</span>
                </div>
                <div className="flex justify-between">
                  <span>Refundable caution deposit</span>
                  <span className="font-medium">
                    {selectedRoom.cautionDepositGhs > 0
                      ? formatGhs(selectedRoom.cautionDepositGhs)
                      : "GH₵ 0"}
                  </span>
                </div>
                <div className="flex justify-between">
                  <span>Agent / viewing fee</span>
                  <span className="font-medium text-ok">GH₵ 0 (Direct)</span>
                </div>
                <div className="flex justify-between border-t border-stone-200 pt-1.5 font-semibold text-stone-900">
                  <span>Single total payable via Paystack</span>
                  <span>{formatGhs(roomTotalGhs(selectedRoom))}</span>
                </div>
              </div>

              <div className="grid gap-3 sm:grid-cols-2">
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-stone-700">Full name *</span>
                  <Input
                    value={studentName}
                    onChange={(e) => setStudentName(e.target.value)}
                    placeholder="e.g. Ama Serwaa Mensah"
                    required
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-stone-700">Phone number *</span>
                  <Input
                    type="tel"
                    value={studentPhone}
                    onChange={(e) => setStudentPhone(e.target.value)}
                    placeholder="e.g. 024 555 0192"
                    required
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-stone-700">Email address *</span>
                  <Input
                    type="email"
                    value={studentEmail}
                    onChange={(e) => setStudentEmail(e.target.value)}
                    placeholder="you@gctu.edu.gh"
                    required
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-stone-700">GCTU Index / ID (optional)</span>
                  <Input
                    value={gctuId}
                    onChange={(e) => setGctuId(e.target.value)}
                    placeholder="e.g. 04241234"
                  />
                </label>
              </div>

              <label className="block space-y-1">
                <span className="text-xs font-medium text-stone-700">Move-in note (optional)</span>
                <Input
                  value={moveInNote}
                  onChange={(e) => setMoveInNote(e.target.value)}
                  placeholder="Preferred floor, roommate request, or arrival date"
                />
              </label>

              {formError && (
                <p role="alert" className="text-xs font-medium text-red-600">
                  {formError}
                </p>
              )}

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <span className="text-xs text-stone-500">
                  {selectedAvailability && selectedAvailability.availableNow === 0
                    ? "Room currently full — manager will review waitlist."
                    : "Paystack fees are absorbed inside the listed total, never added on top."}
                </span>
                <Button type="submit" variant="primary">
                  Request bed hold
                </Button>
              </div>
            </form>
          )}

          {/* Student reviews */}
          <div className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5">
            <ReviewsSection
              hostelId={hostel.id}
              hostelName={hostel.name}
              rooms={rooms}
              onReviewSubmitted={() => onToast("Thanks! Your review has been posted.", "ok")}
            />
          </div>

          {/* Location Map */}
          <div className="space-y-2">
            <h3 className="font-display text-base font-bold text-stone-900">Location & route</h3>
            <p className="text-xs text-stone-600">
              {hostel.address} · {hostel.landmark}
            </p>
            <HostelMap lat={hostel.lat} lng={hostel.lng} label={hostel.name} />
          </div>
        </div>
      </div>
    </div>
  );
}
