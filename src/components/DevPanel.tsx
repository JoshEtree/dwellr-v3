import React, { useState } from "react";
import { Download, KeyRound, Lock, RotateCcw, ShieldAlert, X } from "lucide-react";
import { TermsEditor } from "@/components/TermsEditor";
import { Button, Input } from "@/components/ui";
import { formatGhs, roomsOfHostel, roomTotalGhs } from "@/lib/rules";
import { useStore } from "@/lib/store";

const DEFAULT_DEV_PIN = "2468";
const DEV_PIN_STORAGE_KEY = "dwellr_dev_pin";
export const DEV_SESSION_KEY = "dwellr_dev_unlocked";

function getActiveDevPin(): string {
  try {
    const custom = localStorage.getItem(DEV_PIN_STORAGE_KEY)?.trim();
    return custom || DEFAULT_DEV_PIN;
  } catch {
    return DEFAULT_DEV_PIN;
  }
}

interface DevPinModalProps {
  open: boolean;
  onClose: () => void;
  onUnlocked: () => void;
  toast: (message: string, tone?: "ok" | "err" | "info") => void;
}

export function DevPinModal({ open, onClose, onUnlocked, toast }: DevPinModalProps) {
  const [pin, setPin] = useState("");
  const [error, setError] = useState("");

  if (!open) return null;

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (pin.trim() === getActiveDevPin()) {
      sessionStorage.setItem(DEV_SESSION_KEY, "1");
      setPin("");
      setError("");
      onUnlocked();
      onClose();
      toast("Dev mode unlocked", "ok");
      return;
    }
    setError("Incorrect PIN. Dev mode remains locked.");
  }

  function handleClose() {
    setPin("");
    setError("");
    onClose();
  }

  return (
    <div
      role="dialog"
      aria-modal="true"
      aria-label="Unlock Dev mode"
      className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4 backdrop-blur-xs"
    >
      <div className="w-full max-w-sm rounded-2xl border border-stone-200 bg-white p-5 shadow-xl space-y-4">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-10 w-10 items-center justify-center rounded-xl bg-blue-50 text-brand">
              <KeyRound className="h-5 w-5" />
            </div>
            <div>
              <h2 className="font-display text-base font-bold text-stone-900">Unlock Dev mode</h2>
              <p className="text-xs text-stone-500">Restricted platform & split settings</p>
            </div>
          </div>

          <button
            type="button"
            onClick={handleClose}
            aria-label="Close PIN modal"
            className="inline-flex h-10 w-10 items-center justify-center rounded-xl text-stone-400 hover:bg-stone-100 hover:text-stone-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-3">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-stone-700">Enter Dev security code</span>
            <Input
              type="password"
              inputMode="numeric"
              autoFocus
              maxLength={8}
              value={pin}
              onChange={(e) => {
                setPin(e.target.value);
                if (error) setError("");
              }}
              placeholder="••••"
              className="font-mono tracking-widest"
            />
          </label>

          {error && (
            <p role="alert" className="text-xs font-medium text-red-600">
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-1">
            <Button type="button" variant="secondary" onClick={handleClose}>
              Cancel
            </Button>
            <Button type="submit" variant="primary">
              Unlock
            </Button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface DevPanelProps {
  onLocked: () => void;
  toast: (message: string, tone?: "ok" | "err" | "info") => void;
}

export default function DevPanel({ onLocked, toast }: DevPanelProps) {
  const { state: s, actions } = useStore();
  const [selectedHostelId, setSelectedHostelId] = useState(s.hostels[0]?.id ?? "");

  const [currentPin, setCurrentPin] = useState("");
  const [newPin, setNewPin] = useState("");
  const [confirmPin, setConfirmPin] = useState("");
  const [pinError, setPinError] = useState("");
  const [hasCustomPin, setHasCustomPin] = useState<boolean>(() => {
    try {
      return Boolean(localStorage.getItem(DEV_PIN_STORAGE_KEY));
    } catch {
      return false;
    }
  });

  const hostel = s.hostels.find((h) => h.id === selectedHostelId) ?? s.hostels[0];
  if (!hostel) return null;

  const hostelRooms = roomsOfHostel(hostel, s.rooms || []);

  function handleLockDev() {
    sessionStorage.removeItem(DEV_SESSION_KEY);
    if (window.location.hash === "#dev") {
      history.replaceState(null, "", window.location.pathname + window.location.search);
    }
    onLocked();
    toast("Dev mode locked", "info");
  }

  function handleChangePin(e: React.FormEvent) {
    e.preventDefault();
    if (currentPin.trim() !== getActiveDevPin()) {
      setPinError("Current security code is incorrect.");
      return;
    }
    const next = newPin.trim();
    if (next.length < 4 || next.length > 8) {
      setPinError("New security code must be 4 to 8 characters.");
      return;
    }
    if (next !== confirmPin.trim()) {
      setPinError("New security codes do not match.");
      return;
    }

    localStorage.setItem(DEV_PIN_STORAGE_KEY, next);
    setHasCustomPin(true);
    setCurrentPin("");
    setNewPin("");
    setConfirmPin("");
    setPinError("");
    toast("Dev mode security code updated", "ok");
  }

  function handleResetPin() {
    localStorage.removeItem(DEV_PIN_STORAGE_KEY);
    setHasCustomPin(false);
    setCurrentPin("");
    setNewPin("");
    setConfirmPin("");
    setPinError("");
    toast("Dev security code reset to default", "info");
  }

  return (
    <section className="space-y-5">
      <header className="flex flex-wrap items-center justify-between gap-3 border-b border-stone-200/80 pb-4">
        <div>
          <h1 className="font-display text-2xl font-bold text-stone-900">Developer & Split Admin</h1>
          <p className="text-sm text-stone-600">
            Configure hostel platform agreements and Paystack Ghana subaccount routing.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <a
            href="/Dwellr.v4.zip"
            download="Dwellr.v4.zip"
            className="inline-flex min-h-[40px] items-center gap-2 rounded-xl border border-stone-200 bg-white px-3.5 py-2 text-xs font-medium whitespace-nowrap shrink-0 text-stone-800 hover:bg-stone-50"
          >
            <Download className="h-4 w-4 text-brand" />
            <span>Download Dwellr.v4.zip</span>
          </a>
          <Button
            size="sm"
            variant="secondary"
            onClick={() => {
              actions.resetDemoData();
              toast("Demo data reset to defaults", "info");
            }}
          >
            <RotateCcw className="h-4 w-4" />
            <span>Reset seed data</span>
          </Button>
          <Button size="sm" variant="danger" onClick={handleLockDev}>
            <Lock className="h-4 w-4" />
            <span>Lock Dev mode</span>
          </Button>
        </div>
      </header>

      <div className="flex items-start gap-3 rounded-2xl border border-amber-200 bg-amber-50 p-4 text-xs text-amber-950">
        <ShieldAlert className="mt-0.5 h-5 w-5 shrink-0 text-amber-700" />
        <div className="space-y-1">
          <p className="font-semibold">
            Restricted Dev Mode — Client-side rules are for preview only
          </p>
          <p className="text-amber-900">
            All payment totals, platform fee percentages, Paystack split subaccount rules, and
            webhook signature / transaction verification MUST be enforced on a backend server
            before live GHS payouts. Client-side payments are marked{" "}
            <code className="font-mono font-semibold">verified: false</code>.
          </p>
        </div>
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 space-y-4">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display text-base font-bold text-stone-900">
              Agreement & Paystack split
            </h2>
            <p className="text-xs text-stone-500">
              Changes only affect future confirmations. Existing confirmed requests keep their locked{" "}
              <code className="font-mono">Request.terms</code>.
            </p>
          </div>

          <select
            value={hostel.id}
            onChange={(e) => setSelectedHostelId(e.target.value)}
            aria-label="Select hostel for agreement settings"
            className="min-h-[44px] rounded-xl border border-stone-200 bg-white px-3 text-sm font-semibold text-stone-900"
          >
            {s.hostels.map((h) => (
              <option key={h.id} value={h.id}>
                {h.name} ({h.area})
              </option>
            ))}
          </select>
        </div>

        <TermsEditor
          agreement={hostel.agreement}
          sampleAmountGhs={hostelRooms[0] ? roomTotalGhs(hostelRooms[0]) : 5000}
          showSubaccount
          saveLabel="Save agreement"
          onSave={(a) => {
            actions.setAgreement(hostel.id, a);
            toast(`Saved agreement for ${hostel.name}`, "ok");
          }}
        />
      </div>

      <div className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 space-y-3">
        <h2 className="font-display text-base font-bold text-stone-900">
          Rooms in {hostel.name} ({hostelRooms.length})
        </h2>
        <div className="divide-y divide-stone-100 text-xs">
          {hostelRooms.map((rm) => (
            <div
              key={rm.id}
              className="flex flex-wrap items-center justify-between gap-2 py-2.5 tabular-nums"
            >
              <div>
                <span className="font-semibold text-stone-900">{rm.label}</span>
                <span className="text-stone-500">
                  {" "}
                  · {rm.occupancy}-in-a-room · {rm.availableBeds}/{rm.totalBeds} beds
                </span>
              </div>
              <div className="font-mono font-medium text-stone-800">
                {formatGhs(roomTotalGhs(rm))} ({formatGhs(rm.annualRentGhs)} +{" "}
                {formatGhs(rm.cautionDepositGhs)} dep)
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Change Dev mode security code */}
      <form
        onSubmit={handleChangePin}
        className="rounded-2xl border border-stone-200 bg-white p-4 sm:p-5 space-y-4"
      >
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-base font-bold text-stone-900">
              Dev mode security code
            </h2>
            <p className="text-xs text-stone-500">
              {hasCustomPin
                ? "Using custom security code saved on this browser."
                : "Using default security code. Update it below (4–8 digits or characters)."}
            </p>
          </div>
          {hasCustomPin && (
            <Button type="button" size="sm" variant="secondary" onClick={handleResetPin}>
              Reset to default
            </Button>
          )}
        </div>

        <div className="grid gap-3 sm:grid-cols-3">
          <label className="block space-y-1">
            <span className="text-xs font-medium text-stone-700">Current code</span>
            <Input
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={currentPin}
              onChange={(e) => {
                setCurrentPin(e.target.value);
                if (pinError) setPinError("");
              }}
              placeholder="••••"
              className="font-mono tracking-widest"
              required
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-stone-700">New code (4–8 chars)</span>
            <Input
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={newPin}
              onChange={(e) => {
                setNewPin(e.target.value);
                if (pinError) setPinError("");
              }}
              placeholder="••••"
              className="font-mono tracking-widest"
              required
            />
          </label>
          <label className="block space-y-1">
            <span className="text-xs font-medium text-stone-700">Confirm new code</span>
            <Input
              type="password"
              inputMode="numeric"
              maxLength={8}
              value={confirmPin}
              onChange={(e) => {
                setConfirmPin(e.target.value);
                if (pinError) setPinError("");
              }}
              placeholder="••••"
              className="font-mono tracking-widest"
              required
            />
          </label>
        </div>

        {pinError && (
          <p role="alert" className="text-xs font-medium text-red-600">
            {pinError}
          </p>
        )}

        <div className="flex justify-end">
          <Button type="submit" variant="primary">
            Update security code
          </Button>
        </div>
      </form>
    </section>
  );
}
