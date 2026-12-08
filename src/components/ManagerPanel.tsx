import React, { useState } from "react";
import {
  BedDouble,
  CheckCircle2,
  ClipboardList,
  Image as ImageIcon,
  MapPin,
  Plus,
  ShieldAlert,
  XCircle,
} from "lucide-react";
import type { GenderPolicy, Occupancy } from "@/data/types";
import { LocationEditor } from "@/components/Maps";
import { PhotoManager } from "@/components/PhotoManager";
import { Button, Input, StatusBadge } from "@/components/ui";
import {
  deriveRequestStatus,
  effectiveAvailableBeds,
  formatGhs,
  formatHoldRemaining,
  formatPesewas,
  occupancyLabel,
  roomsOfHostel,
  roomTotalGhs,
} from "@/lib/rules";
import { useStore } from "@/lib/store";

type ManagerSubTab = "bookings" | "rooms" | "photos" | "location";

interface ManagerPanelProps {
  onToast: (message: string, tone?: "ok" | "err" | "info") => void;
}

export function ManagerPanel({ onToast }: ManagerPanelProps) {
  const { state, actions } = useStore();
  const [selectedHostelId, setSelectedHostelId] = useState(state.hostels[0]?.id ?? "");
  const [subTab, setSubTab] = useState<ManagerSubTab>("bookings");

  const [roomAssignInputs, setRoomAssignInputs] = useState<Record<string, string>>({});
  const [declineInputs, setDeclineInputs] = useState<Record<string, string>>({});
  const [showAddRoom, setShowAddRoom] = useState(false);

  // Add room form state
  const [newLabel, setNewLabel] = useState("");
  const [newOccupancy, setNewOccupancy] = useState<Occupancy>(2);
  const [newRent, setNewRent] = useState("4500");
  const [newDeposit, setNewDeposit] = useState("200");
  const [newTotalBeds, setNewTotalBeds] = useState("8");
  const [newGender, setNewGender] = useState<GenderPolicy>("Mixed");
  const [newEnsuite, setNewEnsuite] = useState(true);

  const hostel =
    state.hostels.find((h) => h.id === selectedHostelId) ?? state.hostels[0];
  if (!hostel) return null;

  const rooms = roomsOfHostel(hostel, state.rooms);
  const requests = state.requests
    .filter((r) => r.hostelId === hostel.id)
    .sort((a, b) => b.createdAt - a.createdAt);

  const pendingCount = requests.filter((r) => deriveRequestStatus(r) === "pending").length;

  function handleAddRoom(e: React.FormEvent) {
    e.preventDefault();
    const totalBeds = Math.max(1, Math.round(Number(newTotalBeds) || 4));
    const annualRentGhs = Math.max(500, Math.round(Number(newRent) || 3000));
    const cautionDepositGhs = Math.max(0, Math.round(Number(newDeposit) || 0));

    actions.addRoom({
      hostelId: hostel.id,
      label: newLabel.trim() || `${occupancyLabel(newOccupancy)} Room`,
      occupancy: newOccupancy,
      annualRentGhs,
      cautionDepositGhs,
      totalBeds,
      availableBeds: totalBeds,
      genderPolicy: newGender,
      ensuite: newEnsuite,
      amenities: [
        newEnsuite ? "Private washroom" : "Shared washroom",
        "Study desk",
        "Ceiling fan",
      ],
    });
    setNewLabel("");
    setShowAddRoom(false);
    onToast("Room offer added", "ok");
  }

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-end justify-between gap-3 border-b border-stone-200/80 pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-stone-900">Hostel manager</h1>
          <p className="text-sm text-stone-600">
            Update open beds, pricing, booking confirmations, photos, and location pins.
          </p>
        </div>

        <label className="flex items-center gap-2">
          <span className="text-xs font-medium text-stone-600">Managing:</span>
          <select
            value={hostel.id}
            onChange={(e) => setSelectedHostelId(e.target.value)}
            aria-label="Select hostel to manage"
            className="min-h-[44px] rounded-xl border border-stone-200 bg-white px-3 text-sm font-semibold text-stone-900"
          >
            {state.hostels.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name} ({h.area})
              </option>
            ))}
          </select>
        </label>
      </header>

      {/* Sub-navigation */}
      <div
        className="grid grid-cols-2 gap-2 sm:flex sm:flex-wrap"
        role="tablist"
        aria-label="Manager sections"
      >
        {(
          [
            {
              id: "bookings",
              label: `Bookings${pendingCount > 0 ? ` (${pendingCount})` : ""}`,
              icon: <ClipboardList className="h-4 w-4" />,
            },
            { id: "rooms", label: "Beds & pricing", icon: <BedDouble className="h-4 w-4" /> },
            { id: "photos", label: "Photos", icon: <ImageIcon className="h-4 w-4" /> },
            { id: "location", label: "Location", icon: <MapPin className="h-4 w-4" /> },
          ] as const
        ).map((tab) => {
          const active = subTab === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              role="tab"
              aria-selected={active}
              onClick={() => setSubTab(tab.id)}
              className={`inline-flex min-h-[44px] items-center justify-center gap-2 rounded-xl px-4 py-2 text-xs font-semibold transition-colors ${
                active
                  ? "bg-brand text-white"
                  : "border border-stone-200 bg-white text-stone-700 hover:bg-stone-50"
              }`}
            >
              {tab.icon}
              <span>{tab.label}</span>
            </button>
          );
        })}
      </div>

      {/* Bookings queue */}
      {subTab === "bookings" && (
        <div className="space-y-3">
          {requests.length === 0 ? (
            <div className="rounded-2xl border border-stone-200 bg-white p-8 text-center text-sm text-stone-600">
              No student booking requests for {hostel.name} yet.
            </div>
          ) : (
            requests.map((req) => {
              const room = rooms.find((r) => r.id === req.roomId);
              const derived = deriveRequestStatus(req);
              const assignVal = roomAssignInputs[req.id] ?? req.assignedRoomNumber ?? "";
              const declineVal = declineInputs[req.id] ?? "";

              return (
                <article
                  key={req.id}
                  className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3"
                >
                  <div className="flex flex-wrap items-start justify-between gap-2">
                    <div className="space-y-0.5">
                      <div className="flex flex-wrap items-center gap-2">
                        <span className="font-mono text-xs font-semibold text-stone-700 tabular-nums">
                          {req.reference}
                        </span>
                        <StatusBadge
                          tone={
                            derived === "confirmed" || derived === "paid"
                              ? "ok"
                              : derived === "pending"
                                ? "brand"
                                : derived === "declined"
                                  ? "err"
                                  : "muted"
                          }
                          label={derived.toUpperCase()}
                        />
                      </div>
                      <h3 className="font-display text-base font-bold text-stone-900">
                        {req.studentName}
                      </h3>
                      <p className="text-xs text-stone-600">
                        {req.terms?.roomLabel ?? room?.label ?? "Room"} · {req.studentPhone} ·{" "}
                        {req.studentEmail}
                      </p>
                      {req.gctuId && (
                        <p className="text-xs text-stone-500">GCTU ID: {req.gctuId}</p>
                      )}
                      {req.moveInNote && (
                        <p className="text-xs italic text-stone-600">Note: {req.moveInNote}</p>
                      )}
                    </div>

                    <div className="text-right tabular-nums">
                      <div className="font-display text-base font-bold text-stone-900">
                        {formatGhs(
                          req.terms?.totalGhs ?? (room ? roomTotalGhs(room) : 0)
                        )}
                      </div>
                      {derived === "confirmed" && req.holdExpiresAt && (
                        <div className="text-xs font-medium text-ok">
                          {formatHoldRemaining(req.holdExpiresAt)}
                        </div>
                      )}
                    </div>
                  </div>

                  {req.payment && (
                    <div className="flex items-start gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-900">
                      <ShieldAlert className="mt-0.5 h-4 w-4 shrink-0 text-amber-700" />
                      <span>
                        Student submitted {formatPesewas(req.payment.amountPesewas)} (
                        {req.payment.channel}, verified: false). Confirm settlement in Paystack
                        dashboard before releasing keys.
                      </span>
                    </div>
                  )}

                  {derived === "pending" && (
                    <div className="grid gap-2.5 border-t border-stone-100 pt-3 sm:grid-cols-2">
                      <div className="flex items-center gap-2">
                        <Input
                          value={assignVal}
                          onChange={(e) =>
                            setRoomAssignInputs((prev) => ({
                              ...prev,
                              [req.id]: e.target.value,
                            }))
                          }
                          placeholder="Assign room # (e.g. B-204)"
                        />
                        <Button
                          variant="ok"
                          onClick={() => {
                            actions.confirmRequest(req.id, assignVal);
                            onToast(
                              `Confirmed ${req.reference} — 48h bed hold started & terms locked`,
                              "ok"
                            );
                          }}
                        >
                          <CheckCircle2 className="h-4 w-4" />
                          <span>Confirm</span>
                        </Button>
                      </div>

                      <div className="flex items-center gap-2">
                        <Input
                          value={declineVal}
                          onChange={(e) =>
                            setDeclineInputs((prev) => ({
                              ...prev,
                              [req.id]: e.target.value,
                            }))
                          }
                          placeholder="Reason if declining..."
                        />
                        <Button
                          variant="danger"
                          onClick={() => {
                            actions.declineRequest(req.id, declineVal);
                            onToast(`Declined ${req.reference}`, "info");
                          }}
                        >
                          <XCircle className="h-4 w-4" />
                          <span>Decline</span>
                        </Button>
                      </div>
                    </div>
                  )}
                </article>
              );
            })
          )}
        </div>
      )}

      {/* Rooms: beds & pricing/deposit terms */}
      {subTab === "rooms" && (
        <div className="space-y-4">
          <div className="flex flex-wrap items-center justify-between gap-2">
            <p className="text-xs text-stone-600">
              Update physical open beds, annual rent, and refundable caution deposit per room type.
            </p>
            <Button size="sm" variant="primary" onClick={() => setShowAddRoom((v) => !v)}>
              <Plus className="h-4 w-4" />
              <span>{showAddRoom ? "Close form" : "Add room option"}</span>
            </Button>
          </div>

          {showAddRoom && (
            <form
              onSubmit={handleAddRoom}
              className="space-y-3 rounded-2xl border border-stone-200 bg-white p-4"
            >
              <h3 className="text-sm font-semibold text-stone-900">New room option</h3>
              <div className="grid gap-3 sm:grid-cols-3">
                <label className="block space-y-1 sm:col-span-2">
                  <span className="text-xs font-medium text-stone-700">Room label</span>
                  <Input
                    value={newLabel}
                    onChange={(e) => setNewLabel(e.target.value)}
                    placeholder="e.g. 2-in-a-room Deluxe"
                    required
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-stone-700">Occupancy</span>
                  <select
                    value={newOccupancy}
                    onChange={(e) => setNewOccupancy(Number(e.target.value) as Occupancy)}
                    className="min-h-[44px] w-full rounded-xl border border-stone-200 bg-white px-3 text-sm text-stone-900"
                  >
                    <option value={1}>1-in-a-room</option>
                    <option value={2}>2-in-a-room</option>
                    <option value={3}>3-in-a-room</option>
                    <option value={4}>4-in-a-room</option>
                  </select>
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-stone-700">Annual rent (GH₵)</span>
                  <Input
                    type="number"
                    min={500}
                    value={newRent}
                    onChange={(e) => setNewRent(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-stone-700">
                    Caution deposit (GH₵)
                  </span>
                  <Input
                    type="number"
                    min={0}
                    value={newDeposit}
                    onChange={(e) => setNewDeposit(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                </label>
                <label className="block space-y-1">
                  <span className="text-xs font-medium text-stone-700">Total beds</span>
                  <Input
                    type="number"
                    min={1}
                    value={newTotalBeds}
                    onChange={(e) => setNewTotalBeds(e.target.value)}
                    className="font-mono tabular-nums"
                  />
                </label>
              </div>
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-4">
                  <select
                    value={newGender}
                    onChange={(e) => setNewGender(e.target.value as GenderPolicy)}
                    className="min-h-[40px] rounded-xl border border-stone-200 bg-white px-3 text-xs text-stone-800"
                  >
                    <option value="Mixed">Mixed</option>
                    <option value="Female only">Female only</option>
                    <option value="Male only">Male only</option>
                  </select>
                  <label className="inline-flex items-center gap-2 text-xs text-stone-800">
                    <input
                      type="checkbox"
                      checked={newEnsuite}
                      onChange={(e) => setNewEnsuite(e.target.checked)}
                      className="h-4 w-4 accent-brand"
                    />
                    <span>En-suite washroom</span>
                  </label>
                </div>
                <Button type="submit" variant="primary" size="sm">
                  Create room option
                </Button>
              </div>
            </form>
          )}

          {rooms.map((room) => {
            const { availableNow, heldBeds } = effectiveAvailableBeds(room, state.requests);

            return (
              <div
                key={room.id}
                className="rounded-2xl border border-stone-200 bg-white p-4 space-y-3"
              >
                <div className="flex flex-wrap items-start justify-between gap-2">
                  <div>
                    <h3 className="font-display text-base font-bold text-stone-900">
                      {room.label}
                    </h3>
                    <p className="text-xs text-stone-500">
                      {occupancyLabel(room.occupancy)} · {room.genderPolicy} ·{" "}
                      {availableNow} available now ({heldBeds} held)
                    </p>
                  </div>
                  <div className="text-right tabular-nums">
                    <div className="font-display text-base font-bold text-stone-900">
                      {formatGhs(roomTotalGhs(room))}
                    </div>
                    <div className="text-[11px] text-stone-500">Total / academic year</div>
                  </div>
                </div>

                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-stone-700">Open beds (raw)</span>
                    <Input
                      type="number"
                      min={0}
                      max={room.totalBeds}
                      value={room.availableBeds}
                      onChange={(e) =>
                        actions.updateRoom(room.id, {
                          availableBeds: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="font-mono tabular-nums"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-stone-700">Total beds</span>
                    <Input
                      type="number"
                      min={1}
                      value={room.totalBeds}
                      onChange={(e) =>
                        actions.updateRoom(room.id, {
                          totalBeds: Math.max(1, Number(e.target.value) || 1),
                        })
                      }
                      className="font-mono tabular-nums"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-stone-700">Annual rent (GH₵)</span>
                    <Input
                      type="number"
                      min={500}
                      step={50}
                      value={room.annualRentGhs}
                      onChange={(e) =>
                        actions.updateRoom(room.id, {
                          annualRentGhs: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="font-mono tabular-nums"
                    />
                  </label>
                  <label className="block space-y-1">
                    <span className="text-xs font-medium text-stone-700">
                      Caution deposit (GH₵)
                    </span>
                    <Input
                      type="number"
                      min={0}
                      step={50}
                      value={room.cautionDepositGhs}
                      onChange={(e) =>
                        actions.updateRoom(room.id, {
                          cautionDepositGhs: Math.max(0, Number(e.target.value) || 0),
                        })
                      }
                      className="font-mono tabular-nums"
                    />
                  </label>
                </div>
              </div>
            );
          })}
        </div>
      )}

      {/* Photos */}
      {subTab === "photos" && (
        <div className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5">
          <PhotoManager
            hostel={hostel}
            onPhotoAdded={(photoId) => actions.addHostelPhoto(hostel.id, photoId)}
            onPhotoRemoved={(photoId) => actions.removeHostelPhoto(hostel.id, photoId)}
            onToast={onToast}
          />
        </div>
      )}

      {/* Location */}
      {subTab === "location" && (
        <div className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5">
          <LocationEditor
            hostel={hostel}
            onSave={(patch) => actions.updateHostelLocation(hostel.id, patch)}
            onToast={onToast}
          />
        </div>
      )}
    </section>
  );
}
