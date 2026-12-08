import React, { createContext, useCallback, useContext, useEffect, useMemo, useState } from "react";
import { INITIAL_STATE } from "@/data/seed";
import type {
  Agreement,
  AppState,
  Hostel,
  PaymentRecord,
  Request,
  Review,
  RoomOffer,
} from "@/data/types";
import { buildLockedTerms, generateBookingRef, HOLD_DURATION_MS } from "@/lib/rules";

const STORAGE_KEY = "dwellr_v3_state";

function loadInitialState(): AppState {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return INITIAL_STATE;
    const parsed = JSON.parse(raw) as Partial<AppState>;
    if (
      !parsed ||
      !Array.isArray(parsed.hostels) ||
      parsed.hostels.length === 0 ||
      !Array.isArray(parsed.rooms)
    ) {
      return INITIAL_STATE;
    }

    const seedById = new Map(INITIAL_STATE.hostels.map((h) => [h.id, h]));
    const hostels: Hostel[] = parsed.hostels.map((h) => {
      const seed = seedById.get(h.id);
      return {
        ...seed,
        ...h,
        photoIds: Array.isArray(h.photoIds) ? h.photoIds : [],
        defaultPhotos: Array.isArray(h.defaultPhotos)
          ? h.defaultPhotos
          : seed?.defaultPhotos ?? [],
        utilitiesIncluded: Array.isArray(h.utilitiesIncluded)
          ? h.utilitiesIncluded
          : seed?.utilitiesIncluded ?? [],
        rules: Array.isArray(h.rules) ? h.rules : seed?.rules ?? [],
        agreement: h.agreement ??
          seed?.agreement ?? {
            platformFeePct: 5,
            paystackFeePct: 1.95,
            paystackFeeBearer: "hostel",
          },
      };
    });

    const rooms: RoomOffer[] = parsed.rooms.map((r) => ({
      ...r,
      amenities: Array.isArray(r.amenities) ? r.amenities : [],
      cautionDepositGhs: Number.isFinite(r.cautionDepositGhs) ? r.cautionDepositGhs : 0,
    }));

    return {
      version: 3,
      hostels,
      rooms,
      savedIds: Array.isArray(parsed.savedIds) ? parsed.savedIds : [],
      requests: Array.isArray(parsed.requests) ? parsed.requests : [],
      reviews: Array.isArray(parsed.reviews) ? parsed.reviews : INITIAL_STATE.reviews,
    };
  } catch {
    return INITIAL_STATE;
  }
}

export interface CreateRequestInput {
  hostelId: string;
  roomId: string;
  studentName: string;
  studentPhone: string;
  studentEmail: string;
  gctuId?: string;
  moveInNote?: string;
}

export interface CreateReviewInput {
  hostelId: string;
  authorName: string;
  roomType?: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
}

export interface StoreActions {
  toggleSaved: (hostelId: string) => void;
  createRequest: (input: CreateRequestInput) => Request;
  confirmRequest: (requestId: string, assignedRoomNumber?: string) => void;
  declineRequest: (requestId: string, reason: string) => void;
  cancelRequest: (requestId: string) => void;
  recordPayment: (requestId: string, payment: PaymentRecord) => void;
  updateRoom: (
    roomId: string,
    patch: Partial<
      Pick<
        RoomOffer,
        | "label"
        | "occupancy"
        | "annualRentGhs"
        | "cautionDepositGhs"
        | "totalBeds"
        | "availableBeds"
        | "genderPolicy"
        | "ensuite"
        | "amenities"
      >
    >
  ) => void;
  addRoom: (room: Omit<RoomOffer, "id" | "updatedAt">) => void;
  updateHostelLocation: (
    hostelId: string,
    patch: Partial<Pick<Hostel, "address" | "landmark" | "walkMinutesToGctu" | "lat" | "lng">>
  ) => void;
  addHostelPhoto: (hostelId: string, photoId: string) => void;
  removeHostelPhoto: (hostelId: string, photoId: string) => void;
  setAgreement: (hostelId: string, agreement: Agreement) => void;
  addReview: (input: CreateReviewInput) => Review;
  resetDemoData: () => void;
}

interface StoreContextValue {
  state: AppState;
  actions: StoreActions;
}

const StoreContext = createContext<StoreContextValue | null>(null);

export function StoreProvider({ children }: { children: React.ReactNode }) {
  const [state, setState] = useState<AppState>(() => loadInitialState());

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(state));
    } catch {
      // Ignore storage quota errors cleanly
    }
  }, [state]);

  const toggleSaved = useCallback((hostelId: string) => {
    setState((prev) => {
      const exists = prev.savedIds.includes(hostelId);
      return {
        ...prev,
        savedIds: exists
          ? prev.savedIds.filter((id) => id !== hostelId)
          : [...prev.savedIds, hostelId],
      };
    });
  }, []);

  const createRequest = useCallback((input: CreateRequestInput): Request => {
    const existingRefs = new Set<string>();
    const createdAt = Date.now();
    let created: Request | null = null;

    setState((prev) => {
      for (const r of prev.requests) existingRefs.add(r.reference);
      const ref = generateBookingRef(existingRefs);
      const req: Request = {
        id: `req-${createdAt}-${Math.random().toString(36).slice(2, 6)}`,
        reference: ref,
        hostelId: input.hostelId,
        roomId: input.roomId,
        studentName: input.studentName.trim(),
        studentPhone: input.studentPhone.trim(),
        studentEmail: input.studentEmail.trim(),
        gctuId: input.gctuId?.trim() || undefined,
        moveInNote: input.moveInNote?.trim() || undefined,
        createdAt,
        status: "pending",
      };
      created = req;
      return {
        ...prev,
        requests: [req, ...prev.requests],
      };
    });

    if (!created) {
      // Synchronous fallback in case state updater runs deferred
      return {
        id: `req-${createdAt}`,
        reference: generateBookingRef(),
        hostelId: input.hostelId,
        roomId: input.roomId,
        studentName: input.studentName.trim(),
        studentPhone: input.studentPhone.trim(),
        studentEmail: input.studentEmail.trim(),
        gctuId: input.gctuId?.trim() || undefined,
        moveInNote: input.moveInNote?.trim() || undefined,
        createdAt,
        status: "pending",
      };
    }

    return created;
  }, []);

  const confirmRequest = useCallback((requestId: string, assignedRoomNumber?: string) => {
    const now = Date.now();
    setState((prev) => {
      const target = prev.requests.find((r) => r.id === requestId);
      if (!target) return prev;
      const hostel = prev.hostels.find((h) => h.id === target.hostelId);
      const room = prev.rooms.find((rm) => rm.id === target.roomId);
      if (!hostel || !room) return prev;

      // Lock terms snapshot onto Request.terms at confirmation time
      const locked = buildLockedTerms(hostel, room, now);

      return {
        ...prev,
        requests: prev.requests.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: "confirmed",
                confirmedAt: now,
                holdExpiresAt: now + HOLD_DURATION_MS,
                assignedRoomNumber: assignedRoomNumber?.trim() || r.assignedRoomNumber,
                declineReason: undefined,
                terms: locked,
              }
            : r
        ),
      };
    });
  }, []);

  const declineRequest = useCallback((requestId: string, reason: string) => {
    setState((prev) => ({
      ...prev,
      requests: prev.requests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: "declined",
              declineReason: reason.trim() || "No beds available for selected dates",
            }
          : r
      ),
    }));
  }, []);

  const cancelRequest = useCallback((requestId: string) => {
    setState((prev) => ({
      ...prev,
      requests: prev.requests.map((r) =>
        r.id === requestId
          ? {
              ...r,
              status: "cancelled",
            }
          : r
      ),
    }));
  }, []);

  const recordPayment = useCallback((requestId: string, payment: PaymentRecord) => {
    setState((prev) => {
      const req = prev.requests.find((r) => r.id === requestId);
      if (!req || req.status === "paid") return prev;
      return {
        ...prev,
        requests: prev.requests.map((r) =>
          r.id === requestId
            ? {
                ...r,
                status: "paid",
                payment,
              }
            : r
        ),
        rooms: prev.rooms.map((rm) =>
          rm.id === req.roomId
            ? {
                ...rm,
                availableBeds: Math.max(0, rm.availableBeds - 1),
                updatedAt: Date.now(),
              }
            : rm
        ),
      };
    });
  }, []);

  const updateRoom = useCallback(
    (
      roomId: string,
      patch: Partial<
        Pick<
          RoomOffer,
          | "label"
          | "occupancy"
          | "annualRentGhs"
          | "cautionDepositGhs"
          | "totalBeds"
          | "availableBeds"
          | "genderPolicy"
          | "ensuite"
          | "amenities"
        >
      >
    ) => {
      const now = Date.now();
      setState((prev) => {
        const existing = prev.rooms.find((r) => r.id === roomId);
        if (!existing) return prev;
        const nextTotal = patch.totalBeds ?? existing.totalBeds;
        const nextAvailable = Math.min(
          nextTotal,
          Math.max(0, patch.availableBeds ?? existing.availableBeds)
        );
        return {
          ...prev,
          rooms: prev.rooms.map((r) =>
            r.id === roomId
              ? {
                  ...r,
                  ...patch,
                  totalBeds: nextTotal,
                  availableBeds: nextAvailable,
                  updatedAt: now,
                }
              : r
          ),
          hostels: prev.hostels.map((h) =>
            h.id === existing.hostelId ? { ...h, freshnessUpdatedAt: now } : h
          ),
        };
      });
    },
    []
  );

  const addRoom = useCallback((room: Omit<RoomOffer, "id" | "updatedAt">) => {
    const now = Date.now();
    const newRoom: RoomOffer = {
      ...room,
      id: `r-${now}-${Math.random().toString(36).slice(2, 6)}`,
      availableBeds: Math.min(room.totalBeds, Math.max(0, room.availableBeds)),
      updatedAt: now,
    };
    setState((prev) => ({
      ...prev,
      rooms: [...prev.rooms, newRoom],
      hostels: prev.hostels.map((h) =>
        h.id === room.hostelId ? { ...h, freshnessUpdatedAt: now } : h
      ),
    }));
  }, []);

  const updateHostelLocation = useCallback(
    (
      hostelId: string,
      patch: Partial<Pick<Hostel, "address" | "landmark" | "walkMinutesToGctu" | "lat" | "lng">>
    ) => {
      const now = Date.now();
      setState((prev) => ({
        ...prev,
        hostels: prev.hostels.map((h) =>
          h.id === hostelId ? { ...h, ...patch, freshnessUpdatedAt: now } : h
        ),
      }));
    },
    []
  );

  const addHostelPhoto = useCallback((hostelId: string, photoId: string) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      hostels: prev.hostels.map((h) =>
        h.id === hostelId
          ? { ...h, photoIds: [photoId, ...h.photoIds], freshnessUpdatedAt: now }
          : h
      ),
    }));
  }, []);

  const removeHostelPhoto = useCallback((hostelId: string, photoId: string) => {
    const now = Date.now();
    setState((prev) => ({
      ...prev,
      hostels: prev.hostels.map((h) =>
        h.id === hostelId
          ? {
              ...h,
              photoIds: h.photoIds.filter((id) => id !== photoId),
              freshnessUpdatedAt: now,
            }
          : h
      ),
    }));
  }, []);

  const setAgreement = useCallback((hostelId: string, agreement: Agreement) => {
    setState((prev) => ({
      ...prev,
      hostels: prev.hostels.map((h) =>
        h.id === hostelId
          ? {
              ...h,
              agreement: {
                platformFeePct: Math.max(0, Math.min(50, agreement.platformFeePct)),
                paystackFeePct: Math.max(0, Math.min(10, agreement.paystackFeePct)),
                paystackFeeBearer: agreement.paystackFeeBearer,
                subaccountCode: agreement.subaccountCode?.trim() || "",
              },
            }
          : h
      ),
    }));
  }, []);

  const addReview = useCallback((input: CreateReviewInput): Review => {
    const createdAt = Date.now();
    const review: Review = {
      id: `rev-${createdAt}-${Math.random().toString(36).slice(2, 6)}`,
      hostelId: input.hostelId,
      authorName: input.authorName.trim(),
      roomType: input.roomType?.trim() || undefined,
      rating: input.rating,
      comment: input.comment.trim(),
      createdAt,
    };
    setState((prev) => ({
      ...prev,
      reviews: [review, ...(prev.reviews ?? [])],
    }));
    return review;
  }, []);

  const resetDemoData = useCallback(() => {
    setState(INITIAL_STATE);
  }, []);

  const actions = useMemo<StoreActions>(
    () => ({
      toggleSaved,
      createRequest,
      confirmRequest,
      declineRequest,
      cancelRequest,
      recordPayment,
      updateRoom,
      addRoom,
      updateHostelLocation,
      addHostelPhoto,
      removeHostelPhoto,
      setAgreement,
      addReview,
      resetDemoData,
    }),
    [
      toggleSaved,
      createRequest,
      confirmRequest,
      declineRequest,
      cancelRequest,
      recordPayment,
      updateRoom,
      addRoom,
      updateHostelLocation,
      addHostelPhoto,
      removeHostelPhoto,
      setAgreement,
      addReview,
      resetDemoData,
    ]
  );

  const contextValue = useMemo(() => ({ state, actions }), [state, actions]);
  return React.createElement(StoreContext.Provider, { value: contextValue }, children);
}

export function useStore() {
  const ctx = useContext(StoreContext);
  if (!ctx) throw new Error("useStore must be used inside StoreProvider");
  return ctx;
}
