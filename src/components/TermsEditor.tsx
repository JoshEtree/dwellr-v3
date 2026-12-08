import React, { useEffect, useState } from "react";
import type { Agreement, FeeBearer } from "@/data/types";
import { Button, Input } from "@/components/ui";
import {
  computeSplit,
  formatPesewas,
  ghsToPesewas,
  isValidSubaccountCode,
} from "@/lib/rules";

interface TermsEditorProps {
  agreement: Agreement;
  sampleAmountGhs?: number;
  showSubaccount?: boolean;
  saveLabel?: string;
  onSave: (agreement: Agreement) => void;
}

export function TermsEditor({
  agreement,
  sampleAmountGhs = 5000,
  showSubaccount = false,
  saveLabel = "Save terms",
  onSave,
}: TermsEditorProps) {
  const [platformFeePct, setPlatformFeePct] = useState(String(agreement.platformFeePct));
  const [paystackFeePct, setPaystackFeePct] = useState(String(agreement.paystackFeePct));
  const [paystackFeeBearer, setPaystackFeeBearer] = useState<FeeBearer>(
    agreement.paystackFeeBearer
  );
  const [subaccountCode, setSubaccountCode] = useState(agreement.subaccountCode ?? "");
  const [error, setError] = useState("");

  useEffect(() => {
    setPlatformFeePct(String(agreement.platformFeePct));
    setPaystackFeePct(String(agreement.paystackFeePct));
    setPaystackFeeBearer(agreement.paystackFeeBearer);
    setSubaccountCode(agreement.subaccountCode ?? "");
    setError("");
  }, [
    agreement.platformFeePct,
    agreement.paystackFeePct,
    agreement.paystackFeeBearer,
    agreement.subaccountCode,
  ]);

  const draftAgreement: Agreement = {
    platformFeePct: Number(platformFeePct) || 0,
    paystackFeePct: Number(paystackFeePct) || 0,
    paystackFeeBearer,
    subaccountCode: subaccountCode.trim(),
  };

  const sampleSplit = computeSplit(ghsToPesewas(sampleAmountGhs), draftAgreement);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const pFee = Number(platformFeePct);
    const psFee = Number(paystackFeePct);

    if (!Number.isFinite(pFee) || pFee < 0 || pFee > 50) {
      setError("Platform fee must be between 0% and 50%.");
      return;
    }
    if (!Number.isFinite(psFee) || psFee < 0 || psFee > 10) {
      setError("Paystack fee estimate must be between 0% and 10%.");
      return;
    }
    if (showSubaccount && subaccountCode.trim() && !isValidSubaccountCode(subaccountCode)) {
      setError("Paystack subaccount code must start with ACCT_ followed by alphanumeric chars.");
      return;
    }

    setError("");
    onSave({
      platformFeePct: pFee,
      paystackFeePct: psFee,
      paystackFeeBearer,
      subaccountCode: showSubaccount ? subaccountCode.trim() : agreement.subaccountCode,
    });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid gap-3 sm:grid-cols-3">
        <label className="block space-y-1">
          <span className="text-xs font-medium text-stone-700">Platform share (%)</span>
          <Input
            type="number"
            min={0}
            max={50}
            step="0.1"
            value={platformFeePct}
            onChange={(e) => setPlatformFeePct(e.target.value)}
            className="font-mono tabular-nums"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-stone-700">Est. Paystack fee (%)</span>
          <Input
            type="number"
            min={0}
            max={10}
            step="0.05"
            value={paystackFeePct}
            onChange={(e) => setPaystackFeePct(e.target.value)}
            className="font-mono tabular-nums"
          />
        </label>

        <label className="block space-y-1">
          <span className="text-xs font-medium text-stone-700">Paystack fee borne by</span>
          <select
            value={paystackFeeBearer}
            onChange={(e) => setPaystackFeeBearer(e.target.value as FeeBearer)}
            className="min-h-[44px] w-full rounded-xl border border-stone-200 bg-white px-3 text-sm text-stone-900"
          >
            <option value="hostel">Hostel share</option>
            <option value="platform">Platform share</option>
          </select>
        </label>
      </div>

      {showSubaccount && (
        <label className="block space-y-1">
          <span className="text-xs font-medium text-stone-700">
            Paystack subaccount code (optional, ACCT_...)
          </span>
          <Input
            value={subaccountCode}
            onChange={(e) => setSubaccountCode(e.target.value)}
            placeholder="ACCT_xxxxxxxxxxxx"
            className="font-mono"
          />
        </label>
      )}

      <div className="rounded-xl border border-stone-200 bg-stone-50 p-3.5 text-xs text-stone-700 space-y-1.5 tabular-nums">
        <div className="font-semibold text-stone-900">
          Live integer-pesewa split preview (on {formatPesewas(sampleSplit.totalPesewas)} paid by
          student)
        </div>
        <div className="flex justify-between">
          <span>Student pays (single total, no surcharge added)</span>
          <span className="font-mono font-semibold text-stone-900">
            {formatPesewas(sampleSplit.totalPesewas)} ({sampleSplit.totalPesewas}p)
          </span>
        </div>
        <div className="flex justify-between">
          <span>Estimated Paystack fee ({draftAgreement.paystackFeePct}%)</span>
          <span className="font-mono">
            -{formatPesewas(sampleSplit.paystackFeePesewas)} ({sampleSplit.paystackFeePesewas}p)
          </span>
        </div>
        <div className="flex justify-between">
          <span>Platform net share</span>
          <span className="font-mono">
            {formatPesewas(sampleSplit.platformNetPesewas)} ({sampleSplit.platformNetPesewas}p)
          </span>
        </div>
        <div className="flex justify-between border-t border-stone-200 pt-1.5 font-semibold text-ok">
          <span>Hostel net payout</span>
          <span className="font-mono">
            {formatPesewas(sampleSplit.hostelNetPesewas)} ({sampleSplit.hostelNetPesewas}p)
          </span>
        </div>
      </div>

      {error && (
        <p role="alert" className="text-xs font-medium text-red-600">
          {error}
        </p>
      )}

      <div className="flex justify-end">
        <Button type="submit" variant="primary">
          {saveLabel}
        </Button>
      </div>
    </form>
  );
}
