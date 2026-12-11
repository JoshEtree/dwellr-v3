import type { Hostel, PaymentRecord, Request, RoomOffer } from "@/data/types";
import {
  buildLockedTerms,
  isValidSubaccountCode,
} from "@/lib/rules";

export interface PaystackCheckoutOptions {
  key: string;
  email: string;
  amount: number;
  currency: "GHS";
  ref: string;
  subaccount?: string;
  transaction_charge?: number;
  bearer?: "account" | "subaccount";
  metadata: {
    bookingReference: string;
    hostelId: string;
    roomId: string;
    studentName: string;
    custom_fields: Array<{ display_name: string; variable_name: string; value: string }>;
  };
}

interface PaystackHandler {
  openIframe: () => void;
}

interface PaystackPopGlobal {
  setup: (
    opts: PaystackCheckoutOptions & {
      callback: (response: { reference: string }) => void;
      onClose: () => void;
    }
  ) => PaystackHandler;
}

declare global {
  interface Window {
    PaystackPop?: PaystackPopGlobal;
  }
}

export function getPaystackPublicKey(): string {
  return (import.meta.env.VITE_PAYSTACK_PUBLIC_KEY as string | undefined)?.trim() || "";
}

export function isPaystackSplitEnabled(): boolean {
  return import.meta.env.VITE_PAYSTACK_ENABLE_SPLIT === "true";
}

export function buildPaystackOptions(
  request: Request,
  hostel: Hostel,
  room: RoomOffer
): { options: PaystackCheckoutOptions; splitAttached: boolean } {
  const publicKey = getPaystackPublicKey();
  const terms = request.terms ?? buildLockedTerms(hostel, room, request.confirmedAt ?? Date.now());
  const { split, agreement } = terms;

  const options: PaystackCheckoutOptions = {
    key: publicKey,
    email: request.studentEmail,
    amount: split.totalPesewas,
    currency: "GHS",
    ref: `${request.reference}-${Date.now()}`,
    metadata: {
      bookingReference: request.reference,
      hostelId: hostel.id,
      roomId: room.id,
      studentName: request.studentName,
      custom_fields: [
        {
          display_name: "Booking Reference",
          variable_name: "booking_reference",
          value: request.reference,
        },
        {
          display_name: "Hostel",
          variable_name: "hostel_name",
          value: hostel.name,
        },
        {
          display_name: "Room Option",
          variable_name: "room_label",
          value: terms.roomLabel,
        },
      ],
    },
  };

  let splitAttached = false;
  if (isPaystackSplitEnabled() && isValidSubaccountCode(agreement.subaccountCode)) {
    options.subaccount = agreement.subaccountCode!.trim();
    options.transaction_charge = split.platformNetPesewas;
    options.bearer = agreement.paystackFeeBearer === "platform" ? "account" : "subaccount";
    splitAttached = true;
  }

  return { options, splitAttached };
}

function loadPaystackScript(): Promise<void> {
  if (window.PaystackPop) return Promise.resolve();
  return new Promise((resolve, reject) => {
    const existing = document.querySelector<HTMLScriptElement>(
      'script[src="https://js.paystack.co/v1/inline.js"]'
    );
    if (existing) {
      existing.addEventListener("load", () => resolve(), { once: true });
      existing.addEventListener("error", () => reject(new Error("Could not load Paystack")), {
        once: true,
      });
      return;
    }
    const script = document.createElement("script");
    script.src = "https://js.paystack.co/v1/inline.js";
    script.async = true;
    script.onload = () => resolve();
    script.onerror = () => reject(new Error("Could not load Paystack script"));
    document.head.appendChild(script);
  });
}

export async function startPaystackCheckout(params: {
  request: Request;
  hostel: Hostel;
  room: RoomOffer;
  onSuccess: (record: PaymentRecord) => void;
  onCancel: () => void;
  onRequireDemoCheckout: (options: PaystackCheckoutOptions, splitAttached: boolean) => void;
}): Promise<void> {
  const { request, hostel, room, onSuccess, onCancel, onRequireDemoCheckout } = params;
  const terms = request.terms ?? buildLockedTerms(hostel, room, request.confirmedAt ?? Date.now());
  const { options, splitAttached } = buildPaystackOptions(request, hostel, room);

  if (!options.key) {
    onRequireDemoCheckout(options, splitAttached);
    return;
  }

  await loadPaystackScript();
  if (!window.PaystackPop) {
    throw new Error("Paystack checkout unavailable in this browser.");
  }

  const handler = window.PaystackPop.setup({
    ...options,
    callback: (response) => {
      onSuccess({
        reference: request.reference,
        amountPesewas: terms.split.totalPesewas,
        channel: "paystack",
        paidAt: Date.now(),
        verified: false,
        paystackReference: response.reference || request.reference,
        splitSnapshot: terms.split,
      });
    },
    onClose: () => {
      onCancel();
    },
  });

  handler.openIframe();
}
