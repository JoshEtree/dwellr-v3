export type Area = "Tesano" | "Alajo" | "Abeka" | "Lapaz";

export type Occupancy = 1 | 2 | 3 | 4;

export type FeeBearer = "hostel" | "platform";

export type GenderPolicy = "Mixed" | "Female only" | "Male only";

export interface Agreement {
  /** Platform percentage taken out of the single student GH₵ total (e.g., 5 = 5%). */
  platformFeePct: number;
  /** Estimated Paystack Ghana fee percentage taken out of the total (default 1.95%). */
  paystackFeePct: number;
  /** Which party absorbs the Paystack processing fee out of the total (never added onto student). */
  paystackFeeBearer: FeeBearer;
  /** Optional Paystack subaccount code (ACCT_...) used only when split payments are enabled. */
  subaccountCode?: string;
}

export interface SplitBreakdown {
  totalPesewas: number;
  paystackFeePesewas: number;
  platformNetPesewas: number;
  hostelNetPesewas: number;
}

export interface RoomOffer {
  id: string;
  hostelId: string;
  label: string;
  occupancy: Occupancy;
  annualRentGhs: number;
  cautionDepositGhs: number;
  totalBeds: number;
  availableBeds: number;
  genderPolicy: GenderPolicy;
  ensuite: boolean;
  amenities: string[];
  updatedAt: number;
}

export interface Hostel {
  id: string;
  name: string;
  area: Area;
  address: string;
  landmark: string;
  walkMinutesToGctu: number;
  lat: number;
  lng: number;
  managerName: string;
  managerPhone: string;
  description: string;
  utilitiesIncluded: string[];
  rules: string[];
  /** Custom photo IDs stored in IndexedDB */
  photoIds: string[];
  /** Built-in architectural/room photos */
  defaultPhotos: string[];
  verified: boolean;
  freshnessUpdatedAt: number;
  agreement: Agreement;
}

export type StoredRequestStatus =
  | "pending"
  | "confirmed"
  | "declined"
  | "cancelled"
  | "paid";

export type DerivedRequestStatus = StoredRequestStatus | "expired";

export interface LockedTerms {
  lockedAt: number;
  roomLabel: string;
  occupancy: Occupancy;
  annualRentGhs: number;
  cautionDepositGhs: number;
  totalGhs: number;
  agreement: Agreement;
  split: SplitBreakdown;
}

export interface PaymentRecord {
  reference: string;
  amountPesewas: number;
  channel: "paystack" | "demo_checkout";
  paidAt: number;
  /** Client-side recorded payments are always unverified until a backend verifies via Paystack API. */
  verified: boolean;
  paystackReference?: string;
  splitSnapshot: SplitBreakdown;
}

export interface Request {
  id: string;
  reference: string;
  hostelId: string;
  roomId: string;
  studentName: string;
  studentPhone: string;
  studentEmail: string;
  gctuId?: string;
  moveInNote?: string;
  createdAt: number;
  status: StoredRequestStatus;
  confirmedAt?: number;
  holdExpiresAt?: number;
  assignedRoomNumber?: string;
  declineReason?: string;
  terms?: LockedTerms;
  payment?: PaymentRecord;
}

export interface Review {
  id: string;
  hostelId: string;
  authorName: string;
  roomType?: string;
  rating: 1 | 2 | 3 | 4 | 5;
  comment: string;
  createdAt: number;
}

export interface AppState {
  version: number;
  hostels: Hostel[];
  rooms: RoomOffer[];
  savedIds: string[];
  requests: Request[];
  reviews: Review[];
}

export interface ExplorePresetFilter {
  area?: Area | "All";
  occupancy?: Occupancy | "All";
}
