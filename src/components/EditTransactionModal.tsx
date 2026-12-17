"use client";

import { useEffect, useState } from "react";
import { formatINR } from "@/lib/calculations";
import { UpdateTransactionInput } from "@/lib/dataService";
import { Transaction } from "@/types/khaata";
import { CheckCircle2, X } from "lucide-react";

interface EditTransactionModalProps {
  isOpen: boolean;
  transaction: Transaction | null;
  onClose: () => void;
  onSave: (tx: Transaction, values: UpdateTransactionInput) => Promise<void>;
}

export function EditTransactionModal({
  isOpen,
  transaction,
  onClose,
  onSave,
}: EditTransactionModalProps) {
  const [principalStr, setPrincipalStr] = useState("0");
  const [interestStr, setInterestStr] = useState("0");
  const [penaltyStr, setPenaltyStr] = useState("0");
  const [paymentDate, setPaymentDate] = useState("");
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !transaction) return;
    setPrincipalStr(String(transaction.principal_amount));
    setInterestStr(String(transaction.interest_amount));
    setPenaltyStr(String(transaction.penalty_amount || 0));
    setPaymentDate(transaction.payment_date);
    setNotes(transaction.notes || "");
    setError(null);
    setSubmitting(false);
  }, [isOpen, transaction]);

  if (!isOpen || !transaction) return null;

  const pAmt = Math.max(0, parseFloat(principalStr) || 0);
  const iAmt = Math.max(0, parseFloat(interestStr) || 0);
  const penAmt = Math.max(0, parseFloat(penaltyStr) || 0);
  const total = Math.round((pAmt + iAmt + penAmt) * 100) / 100;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (total <= 0) {
      setError("Total payment must be greater than ₹0.");
      return;
    }
    try {
      setSubmitting(true);
      await onSave(transaction, {
        principal_amount: pAmt,
        interest_amount: iAmt,
        penalty_amount: penAmt,
        payment_date: paymentDate,
        notes,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : "Could not update entry.");
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="flex max-h-[90vh] w-full max-w-md flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2 className="text-base font-extrabold text-[#0F172A]">
              Edit Payment / Kist
            </h2>
            <p className="text-xs text-slate-500">
              Update Mool, Byaj, Penalty, Date or Note
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close edit modal"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 hover:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4 overflow-y-auto px-5 py-4">
          {error && (
            <div className="rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-xs font-semibold text-rose-700">
              {error}
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Mool / Principal (₹)
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={principalStr}
                onChange={(e) => setPrincipalStr(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold text-[#0F172A] tabular-nums outline-none focus:border-[#064E3B] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Byaj / Interest (₹)
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={interestStr}
                onChange={(e) => setInterestStr(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold text-[#064E3B] tabular-nums outline-none focus:border-[#064E3B] focus:bg-white"
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Penalty (₹)
              </label>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={penaltyStr}
                onChange={(e) => setPenaltyStr(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-bold text-rose-700 tabular-nums outline-none focus:border-[#064E3B] focus:bg-white"
              />
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
                Payment Date
              </label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-[#0F172A] outline-none focus:border-[#064E3B] focus:bg-white"
                required
              />
            </div>
          </div>

          <div>
            <label className="mb-1 block text-xs font-bold uppercase text-slate-600">
              Notes
            </label>
            <input
              type="text"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="e.g. Kist 4/10 (UPI)"
              className="w-full rounded-xl border border-slate-200 bg-slate-50 px-3 py-2.5 text-sm font-medium text-[#0F172A] outline-none focus:border-[#064E3B] focus:bg-white"
            />
          </div>

          <div className="flex items-center justify-between rounded-xl bg-slate-900 px-3.5 py-2.5 text-xs text-white">
            <span className="text-slate-300">Updated Total</span>
            <span className="text-base font-extrabold text-emerald-400 tabular-nums">
              {formatINR(total)}
            </span>
          </div>

          <div className="flex gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[44px] flex-1 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[44px] flex-[1.6] items-center justify-center gap-1.5 rounded-xl bg-[#064E3B] text-sm font-bold text-white disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              {submitting ? "Saving..." : "Save Entry"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
