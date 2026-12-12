import React, { useEffect, useState } from "react";
import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  CreditCard,
  Search,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import type { DerivedRequestStatus, ExplorePresetFilter, Request } from "@/data/types";
import { Button, StatusBadge } from "@/components/ui";
import {
  type PaystackCheckoutOptions,
  startPaystackCheckout,
} from "@/lib/paystack";
import {
  buildLockedTerms,
  deriveRequestStatus,
  formatGhs,
  formatHoldRemaining,
  formatPesewas,
  occupancyLabel,
} from "@/lib/rules";
import { useStore } from "@/lib/store";

interface RequestsProps {
  onSeeSimilar: (filter: ExplorePresetFilter) => void;
  onGoExplore: () => void;
  onToast: (message: string, tone?: "ok" | "err" | "info") => void;
}

function statusMeta(status: DerivedRequestStatus) {
  switch (status) {
    case "pending":
      return {
        tone: "brand" as const,
        icon: <Clock className="h-3.5 w-3.5" />,
        label: "Awaiting manager",
      };
    case "confirmed":
      return {
        tone: "ok" as const,
        icon: <CheckCircle2 className="h-3.5 w-3.5" />,
        label: "Confirmed · 48h hold",
      };
    case "paid":
      return {
        tone: "ok" as const,
        icon: <CheckCircle2 className="h-3.5 w-3.5" />,
        label: "Paid (unverified)",
      };
    case "expired":
      return {
        tone: "warn" as const,
        icon: <AlertTriangle className="h-3.5 w-3.5" />,
        label: "Hold expired",
      };
    case "declined":
      return {
        tone: "err" as const,
        icon: <XCircle className="h-3.5 w-3.5" />,
        label: "Declined",
      };
    case "cancelled":
      return {
        tone: "muted" as const,
        icon: <XCircle className="h-3.5 w-3.5" />,
        label: "Cancelled",
      };
  }
}

export function Requests({ onSeeSimilar, onGoExplore, onToast }: RequestsProps) {
  const { state, actions } = useStore();
  const [now, setNow] = useState(() => Date.now());
  const [demoModal, setDemoModal] = useState<{
    request: Request;
    options: PaystackCheckoutOptions;
    splitAttached: boolean;
  } | null>(null);

  useEffect(() => {
    const timer = window.setInterval(() => setNow(Date.now()), 30000);
    return () => window.clearInterval(timer);
  }, []);

  async function handlePay(req: Request) {
    const hostel = state.hostels.find((h) => h.id === req.hostelId);
    const room = state.rooms.find((r) => r.id === req.roomId);
    if (!hostel || !room) {
      onToast("Hostel or room data missing", "err");
      return;
    }

    try {
      await startPaystackCheckout({
        request: req,
        hostel,
        room,
        onSuccess: (record) => {
          actions.recordPayment(req.id, record);
          onToast(`Payment recorded for ${req.reference} (awaiting server verification)`, "ok");
        },
        onCancel: () => {
          onToast("Paystack checkout closed", "info");
        },
        onRequireDemoCheckout: (options, splitAttached) => {
          setDemoModal({ request: req, options, splitAttached });
        },
      });
    } catch {
      onToast("Could not launch Paystack checkout", "err");
    }
  }

  function completeDemoPayment() {
    if (!demoModal) return;
    const { request } = demoModal;
    const hostel = state.hostels.find((h) => h.id === request.hostelId);
    const room = state.rooms.find((r) => r.id === request.roomId);
    if (!hostel || !room) return;

    const terms =
      request.terms ?? buildLockedTerms(hostel, room, request.confirmedAt ?? Date.now());
    actions.recordPayment(request.id, {
      reference: request.reference,
      amountPesewas: terms.split.totalPesewas,
      channel: "demo_checkout",
      paidAt: Date.now(),
      verified: false,
      paystackReference: `DEMO-${request.reference}`,
      splitSnapshot: terms.split,
    });
    setDemoModal(null);
    onToast(`Demo payment recorded for ${request.reference} (unverified)`, "ok");
  }

  const sortedRequests = [...state.requests].sort((a, b) => b.createdAt - a.createdAt);

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-stone-200/80 pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-stone-900">Booking requests</h1>
          <p className="text-sm text-stone-600">
            Track manager confirmations, 48-hour bed holds, and Paystack GHS receipts.
          </p>
        </div>
        <span className="text-xs font-medium text-stone-600 tabular-nums">
          {sortedRequests.length} {sortedRequests.length === 1 ? "request" : "requests"}
        </span>
      </header>

      {sortedRequests.length === 0 ? (
        <div className="rounded-2xl border border-stone-200 bg-white px-6 py-12 text-center">
          <h2 className="font-display text-lg font-bold text-stone-900">
            No booking requests yet
          </h2>
          <p className="mx-auto mt-1 max-w-md text-sm text-stone-600">
            Pick a hostel around GCTU and request a free 48-hour bed hold before paying.
          </p>
          <div className="mt-5 flex justify-center">
            <Button variant="primary" onClick={onGoExplore}>
              Explore hostels
            </Button>
          </div>
        </div>
      ) : (
        <div className="space-y-4">
          {sortedRequests.map((req) => {
            const hostel = state.hostels.find((h) => h.id === req.hostelId);
            const room = state.rooms.find((r) => r.id === req.roomId);
            const derived = deriveRequestStatus(req, now);
            const badge = statusMeta(derived);

            const lockedTotalGhs =
              req.terms?.totalGhs ??
              (room ? room.annualRentGhs + room.cautionDepositGhs : 0);

            return (
              <article
                key={req.id}
                className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 space-y-4"
              >
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div className="space-y-1">
                    <div className="flex flex-wrap items-center gap-2">
                      <span className="font-mono text-xs font-semibold text-stone-700 tabular-nums">
                        {req.reference}
                      </span>
                      <StatusBadge tone={badge.tone} icon={badge.icon} label={badge.label} />
                    </div>
                    <h2 className="font-display text-lg font-bold text-stone-900">
                      {hostel?.name ?? "Hostel"}
                    </h2>
                    <p className="text-xs text-stone-600">
                      {req.terms?.roomLabel ?? room?.label ?? "Room"} ·{" "}
                      {occupancyLabel(req.terms?.occupancy ?? room?.occupancy ?? 2)} ·{" "}
                      {hostel?.area ?? "Accra"}
              </p>
              {req.assignedRoomNumber && (
                <div className="mt-2 inline-flex items-center gap-1.5 rounded-lg border border-blue-200 bg-blue-50 px-2.5 py-1 text-xs font-bold text-blue-900">
                  <span className="h-2 w-2 rounded-full bg-blue-600" />
                  <span>Assigned Room: {req.assignedRoomNumber}</span>
                </div>
              )}
                  </div>

                  <div className="text-right tabular-nums">
                    <div className="text-xs text-stone-500">
                      {req.terms ? "Locked annual total" : "Listed annual total"}
                    </div>
                    <div className="font-display text-lg font-bold text-stone-900">
                      {formatGhs(lockedTotalGhs)}
                    </div>
                  </div>
                </div>

                {derived === "confirmed" && req.holdExpiresAt && (
                  <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-900">
                    <span className="font-medium">
                      Your bed is reserved. Complete Paystack payment before the 48-hour hold ends.
                    </span>
                    <span className="font-mono font-semibold tabular-nums">
                      {formatHoldRemaining(req.holdExpiresAt, now)}
                    </span>
                  </div>
                )}

                {derived === "declined" && req.declineReason && (
                  <div className="rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-xs text-red-800">
                    Reason from manager: {req.declineReason}
                  </div>
                )}

                {derived === "expired" && (
                  <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                    Your 48-hour hold window elapsed and the bed was released back to general
                    availability.
                  </div>
                )}

                {req.payment && (
                  <div className="space-y-2 rounded-xl border border-amber-200 bg-amber-50/60 p-3.5 text-xs text-stone-800">
                    <div className="flex flex-wrap items-center justify-between gap-2">
                      <span className="font-semibold text-stone-900">
                        Client receipt: {req.payment.paystackReference ?? req.payment.reference}
                      </span>
                      <span className="font-mono font-semibold tabular-nums">
                        {formatPesewas(req.payment.amountPesewas)} paid
                      </span>
                    </div>
                    <p className="flex items-start gap-1.5 text-amber-900">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                      <span>
                        Recorded client-side (verified: false). Server-side Paystack verification is
                        required before funds are settled or paid out to the hostel.
                      </span>
                    </p>
                  </div>
                )}

                <div className="flex flex-wrap items-center justify-between gap-2 border-t border-stone-100 pt-3">
                  <div className="text-xs text-stone-500">
                    Student: {req.studentName} · {req.studentPhone}
                  </div>

                  <div className="flex flex-wrap items-center gap-2">
                    {hostel && (
                      <Button
                        size="sm"
                        variant="secondary"
                        onClick={() =>
                          onSeeSimilar({
                            area: hostel.area,
                            occupancy: req.terms?.occupancy ?? room?.occupancy,
                          })
                        }
                      >
                        <Search className="h-3.5 w-3.5" />
                        <span>See similar</span>
                      </Button>
                    )}

                    {(derived === "pending" || derived === "confirmed") && (
                      <Button
                        size="sm"
                        variant="ghost"
                        onClick={() => {
                          actions.cancelRequest(req.id);
                          onToast(`Cancelled ${req.reference}`, "info");
                        }}
                      >
                        Cancel
                      </Button>
                    )}

                    {derived === "confirmed" && (
                      <Button size="sm" variant="ok" onClick={() => handlePay(req)}>
                        <CreditCard className="h-4 w-4" />
                        <span>Pay {formatGhs(lockedTotalGhs)}</span>
                      </Button>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      )}

      {/* Fallback checkout modal when VITE_PAYSTACK_PUBLIC_KEY is unset */}
      {demoModal && (
        <div
          role="dialog"
          aria-modal="true"
          aria-label="Paystack Ghana checkout preview"
          className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
        >
          <div className="w-full max-w-md space-y-4 rounded-2xl border border-stone-200 bg-white p-5 shadow-xl">
            <div className="space-y-1">
              <h3 className="font-display text-lg font-bold text-stone-900">
                Paystack GHS Checkout (Local Preview)
              </h3>
              <p className="text-xs text-stone-600">
                <code className="font-mono">VITE_PAYSTACK_PUBLIC_KEY</code> is not set in this
                environment. Reviewing the exact client payload below:
              </p>
            </div>

            <div className="space-y-1.5 rounded-xl bg-stone-50 p-3 text-xs text-stone-800 tabular-nums">
              <div className="flex justify-between">
                <span>Reference</span>
                <span className="font-mono font-semibold">{demoModal.options.ref}</span>
              </div>
              <div className="flex justify-between">
                <span>Single student total</span>
                <span className="font-semibold">
                  {formatPesewas(demoModal.options.amount)} ({demoModal.options.amount} pesewas)
                </span>
              </div>
              <div className="flex justify-between">
                <span>Split fields attached</span>
                <span className="font-mono">
                  {demoModal.splitAttached ? demoModal.options.subaccount : "Disabled / none"}
                </span>
              </div>
            </div>

            <p className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
              Client-side payments are marked <strong>verified: false</strong> and require
              backend Paystack verification before payout.
            </p>

            <div className="flex justify-end gap-2">
              <Button variant="secondary" onClick={() => setDemoModal(null)}>
                Cancel
              </Button>
              <Button variant="ok" onClick={completeDemoPayment}>
                Record test payment
              </Button>
            </div>
          </div>
        </div>
      )}
    </section>
  );
}
