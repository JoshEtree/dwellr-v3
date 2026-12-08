import type {
  Agreement,
  DerivedRequestStatus,
  Hostel,
  LockedTerms,
  Request,
  RoomOffer,
  SplitBreakdown,
} from "@/data/types";

export const HOLD_DURATION_MS = 48 * 60 * 60 * 1000;
export const DEFAULT_PAYSTACK_FEE_PCT = 1.95;

export function ghsToPesewas(ghs: number): number {
  if (!Number.isFinite(ghs)) return 0;
  return Math.max(0, Math.round(ghs * 100));
}

export function pesewasToGhs(pesewas: number): number {
  return Math.round(pesewas) / 100;
}

export function formatGhs(ghs: number): string {
  const safe = Number.isFinite(ghs) ? ghs : 0;
  return `GH₵ ${safe.toLocaleString("en-GH", {
    minimumFractionDigits: safe % 1 === 0 ? 0 : 2,
    maximumFractionDigits: 2,
  })}`;
}

export function formatPesewas(pesewas: number): string {
  return formatGhs(pesewasToGhs(pesewas));
}

export function roomTotalGhs(room: Pick<RoomOffer, "annualRentGhs" | "cautionDepositGhs">): number {
  return Math.max(0, Math.round(room.annualRentGhs) + Math.round(room.cautionDepositGhs));
}

/**
 * Generates a unique human-readable Dwellr booking reference in the format DWLR-XXXXX.
 */
export function generateBookingRef(existingRefs?: Set<string>): string {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  for (let attempt = 0; attempt < 24; attempt++) {
    let suffix = "";
    for (let i = 0; i < 5; i++) {
      suffix += chars[Math.floor(Math.random() * chars.length)];
    }
    const candidate = `DWLR-${suffix}`;
    if (!existingRefs || !existingRefs.has(candidate)) {
      return candidate;
    }
  }
  return `DWLR-${Date.now().toString(36).slice(-5).toUpperCase()}`;
}

/**
 * Computes exact integer-pesewa split out of the single GH₵ total paid by the student.
 * Platform share and estimated Paystack fee (1.95%) ALWAYS come out of `totalPesewas`,
 * never added on top of what the student pays.
 * Guarantees: hostelNetPesewas + platformNetPesewas + paystackFeePesewas === totalPesewas.
 */
export function computeSplit(totalPesewas: number, agreement: Agreement): SplitBreakdown {
  const safeTotal = Math.max(0, Math.round(totalPesewas));
  const paystackBps = Math.max(
    0,
    Math.round((agreement.paystackFeePct ?? DEFAULT_PAYSTACK_FEE_PCT) * 100)
  );
  const platformBps = Math.max(0, Math.min(5000, Math.round((agreement.platformFeePct ?? 0) * 100)));

  const paystackFeePesewas = Math.min(safeTotal, Math.round((safeTotal * paystackBps) / 10000));
  const platformGrossPesewas = Math.round((safeTotal * platformBps) / 10000);

  let platformNetPesewas = 0;
  let hostelNetPesewas = 0;

  if (agreement.paystackFeeBearer === "platform") {
    platformNetPesewas = Math.max(0, platformGrossPesewas - paystackFeePesewas);
    hostelNetPesewas = Math.max(0, safeTotal - paystackFeePesewas - platformNetPesewas);
  } else {
    platformNetPesewas = Math.min(safeTotal - paystackFeePesewas, platformGrossPesewas);
    hostelNetPesewas = Math.max(0, safeTotal - paystackFeePesewas - platformNetPesewas);
  }

  return {
    totalPesewas: safeTotal,
    paystackFeePesewas,
    platformNetPesewas,
    hostelNetPesewas,
  };
}

export function roomsOfHostel(hostel: Hostel | string, rooms: RoomOffer[]): RoomOffer[] {
  const hostelId = typeof hostel === "string" ? hostel : hostel.id;
  return rooms
    .filter((r) => r.hostelId === hostelId)
    .sort((a, b) => a.occupancy - b.occupancy || a.annualRentGhs - b.annualRentGhs);
}

export function deriveRequestStatus(req: Request, now: number = Date.now()): DerivedRequestStatus {
  if (req.status === "confirmed") {
    const expiresAt =
      req.holdExpiresAt ?? (req.confirmedAt ? req.confirmedAt + HOLD_DURATION_MS : undefined);
    if (expiresAt !== undefined && now > expiresAt) {
      return "expired";
    }
  }
  return req.status;
}

export function isActiveHold(req: Request, now: number = Date.now()): boolean {
  return deriveRequestStatus(req, now) === "confirmed";
}

/**
 * Computes active 48h bed holds per roomId.
 */
export function computeHeldBedsMap(
  requests: Request[],
  now: number = Date.now()
): Record<string, number> {
  const counts: Record<string, number> = {};
  for (const req of requests) {
    if (isActiveHold(req, now)) {
      counts[req.roomId] = (counts[req.roomId] ?? 0) + 1;
    }
  }
  return counts;
}

export function effectiveAvailableBeds(
  room: RoomOffer,
  requests: Request[],
  now: number = Date.now()
): { availableNow: number; heldBeds: number } {
  let heldBeds = 0;
  for (const req of requests) {
    if (req.roomId === room.id && isActiveHold(req, now)) {
      heldBeds += 1;
    }
  }
  return {
    availableNow: Math.max(0, room.availableBeds - heldBeds),
    heldBeds,
  };
}

export function hostelAvailableBeds(
  hostel: Hostel,
  rooms: RoomOffer[],
  requests: Request[],
  now: number = Date.now()
): number {
  return roomsOfHostel(hostel, rooms).reduce(
    (sum, r) => sum + effectiveAvailableBeds(r, requests, now).availableNow,
    0
  );
}

export function lowestAnnualTotalGhs(hostel: Hostel, rooms: RoomOffer[]): number | null {
  const list = roomsOfHostel(hostel, rooms);
  if (list.length === 0) return null;
  return list.reduce((min, r) => Math.min(min, roomTotalGhs(r)), Infinity);
}

export function buildLockedTerms(
  hostel: Hostel,
  room: RoomOffer,
  now: number = Date.now()
): LockedTerms {
  const totalGhs = roomTotalGhs(room);
  const totalPesewas = ghsToPesewas(totalGhs);
  const agreementCopy: Agreement = {
    platformFeePct: hostel.agreement.platformFeePct,
    paystackFeePct: hostel.agreement.paystackFeePct,
    paystackFeeBearer: hostel.agreement.paystackFeeBearer,
    subaccountCode: hostel.agreement.subaccountCode,
  };

  return {
    lockedAt: now,
    roomLabel: room.label,
    occupancy: room.occupancy,
    annualRentGhs: room.annualRentGhs,
    cautionDepositGhs: room.cautionDepositGhs,
    totalGhs,
    agreement: agreementCopy,
    split: computeSplit(totalPesewas, agreementCopy),
  };
}

export function formatHoldRemaining(holdExpiresAt: number, now: number = Date.now()): string {
  const diff = holdExpiresAt - now;
  if (diff <= 0) return "Hold expired";
  const totalMinutes = Math.floor(diff / 60000);
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (hours >= 1) {
    return `${hours}h ${minutes}m left to pay`;
  }
  return `${minutes}m left to pay`;
}

export function freshnessLabel(updatedAt: number, now: number = Date.now()): string {
  const diffDays = Math.max(0, Math.floor((now - updatedAt) / (24 * 60 * 60 * 1000)));
  if (diffDays === 0) return "Updated today";
  if (diffDays === 1) return "Updated yesterday";
  if (diffDays < 7) return `Updated ${diffDays}d ago`;
  const weeks = Math.floor(diffDays / 7);
  return weeks === 1 ? "Updated 1w ago" : `Updated ${weeks}w ago`;
}

export function occupancyLabel(occupancy: number): string {
  return `${occupancy}-in-a-room`;
}

export function isValidSubaccountCode(code?: string): boolean {
  if (!code) return false;
  return /^ACCT_[A-Za-z0-9]{6,}$/.test(code.trim());
}
