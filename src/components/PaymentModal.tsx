"use client";

import { useEffect, useState } from "react";
import {
  addFrequencyToDate,
  formatINR,
  formatShortDate,
  getBorrowerCycleBreakdown,
  getOverdueDays,
  getTodayISO,
  parseKistPlan,
} from "@/lib/calculations";
import { Borrower, RecordPaymentInput } from "@/types/khaata";
import { AlertTriangle, CalendarArrowUp, CheckCircle2, ShieldCheck, X } from "lucide-react";

export type PaymentPreset = "kist" | "interest" | "full_close";

interface PaymentModalProps {
  isOpen: boolean;
  borrower: Borrower | null;
  initialPreset?: PaymentPreset;
  onClose: () => void;
  onConfirm: (input: RecordPaymentInput) => Promise<void>;
}

export function PaymentModal({
  isOpen,
  borrower,
  initialPreset,
  onClose,
  onConfirm,
}: PaymentModalProps) {
  const [preset, setPreset] = useState<PaymentPreset>("interest");
  const [interestStr, setInterestStr] = useState("0");
  const [principalStr, setPrincipalStr] = useState("0");
  const [penaltyStr, setPenaltyStr] = useState("0");
  const [paymentDate, setPaymentDate] = useState(getTodayISO());
  const [advanceDueDate, setAdvanceDueDate] = useState(true);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen || !borrower) return;
    const today = getTodayISO();
    const breakdown = getBorrowerCycleBreakdown(borrower, today);
    const kist = parseKistPlan(borrower);
    const chosen: PaymentPreset =
      initialPreset || (kist ? "kist" : "interest");

    setPreset(chosen);
    if (chosen === "full_close") {
      setInterestStr(String(breakdown.cycleInterestDue));
      setPrincipalStr(String(borrower.remaining_principal));
      setAdvanceDueDate(false);
      setNotes("Full settlement (ek saath chukta)");
    } else if (chosen === "kist" && kist) {
      setInterestStr(String(breakdown.cycleInterestDue));
      setPrincipalStr(String(breakdown.cyclePrincipalDue));
      setAdvanceDueDate(true);
      setNotes(`Kist ${kist.paidInstallments + 1}/${kist.totalInstallments}`);
    } else {
      setInterestStr(String(breakdown.cycleInterestDue));
      setPrincipalStr("0");
      setAdvanceDueDate(true);
      setNotes("");
    }
    setPenaltyStr(String(breakdown.accruedPenalty));
    setPaymentDate(today);
    setError(null);
    setSubmitting(false);
  }, [isOpen, borrower, initialPreset]);

  if (!isOpen || !borrower) return null;

  const today = getTodayISO();
  const breakdown = getBorrowerCycleBreakdown(borrower, today);
  const kist = parseKistPlan(borrower);
  const lateDays = getOverdueDays(borrower, today);

  const handlePresetChange = (next: PaymentPreset) => {
    setPreset(next);
    if (next === "kist" && kist) {
      setInterestStr(String(breakdown.cycleInterestDue));
      setPrincipalStr(String(breakdown.cyclePrincipalDue));
      setPenaltyStr(String(breakdown.accruedPenalty));
      setAdvanceDueDate(true);
      setNotes(`Kist ${kist.paidInstallments + 1}/${kist.totalInstallments}`);
    } else if (next === "interest") {
      setInterestStr(String(breakdown.cycleInterestDue));
      setPrincipalStr("0");
      setPenaltyStr(String(breakdown.accruedPenalty));
      setAdvanceDueDate(true);
      setNotes("");
    } else {
      setInterestStr(String(breakdown.cycleInterestDue));
      setPrincipalStr(String(borrower.remaining_principal));
      setPenaltyStr(String(breakdown.accruedPenalty));
      setAdvanceDueDate(false);
      setNotes("Full settlement (ek saath chukta)");
    }
  };

  const interestAmt = Math.max(0, parseFloat(interestStr) || 0);
  const rawPrincipalAmt = Math.max(0, parseFloat(principalStr) || 0);
  const principalAmt = Math.min(borrower.remaining_principal, rawPrincipalAmt);
  const penaltyAmt = Math.max(0, parseFloat(penaltyStr) || 0);
  const totalPayment =
    Math.round((interestAmt + principalAmt + penaltyAmt) * 100) / 100;
  const projectedRemaining = Math.max(
    0,
    Math.round((borrower.remaining_principal - principalAmt) * 100) / 100
  );
  const projectedNextDue =
    advanceDueDate && projectedRemaining > 0
      ? addFrequencyToDate(borrower.next_due_date, borrower.frequency)
      : borrower.next_due_date;

  const resolvedType: "interest" | "principal" | "both" =
    interestAmt > 0 && principalAmt > 0
      ? "both"
      : principalAmt > 0
        ? "principal"
        : "interest";

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (totalPayment <= 0) {
      setError("Please enter a payment amount greater than ₹0.");
      return;
    }

    try {
      setSubmitting(true);
      await onConfirm({
        borrower_id: borrower.id,
        type: resolvedType,
        interest_amount: interestAmt,
        principal_amount: principalAmt,
        penalty_amount: penaltyAmt,
        payment_date: paymentDate,
        advance_due_date: advanceDueDate,
        notes,
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to record payment."
      );
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-900/50 backdrop-blur-[2px] sm:items-center sm:p-4"
      role="dialog"
      aria-modal="true"
      aria-labelledby="payment-modal-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2
              id="payment-modal-title"
              className="text-lg font-extrabold text-[#0F172A]"
            >
              {preset === "full_close"
                ? "Full Settlement (चुकता करें)"
                : "Mark Payment Received"}
            </h2>
            <p className="text-xs text-slate-500">
              {borrower.name} • Baaki Mool{" "}
              <span className="font-bold text-[#0F172A]">
                {formatINR(borrower.remaining_principal)}
              </span>
              {kist
                ? ` • Kist ${kist.paidInstallments + 1}/${kist.totalInstallments}`
                : ""}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close payment modal"
            className="flex h-9 w-9 items-center justify-center rounded-full bg-slate-100 text-slate-600 transition hover:bg-slate-200"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="overflow-y-auto px-5 py-4">
          <div className="space-y-4">
            {error && (
              <div className="rounded-xl border border-rose-200 bg-rose-50 px-3.5 py-2.5 text-xs font-semibold text-rose-700">
                {error}
              </div>
            )}

            {/* Quick Presets */}
            <div>
              <label className="mb-1.5 block text-xs font-bold uppercase tracking-wide text-slate-600">
                Select Payment Type
              </label>
              <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-slate-100 p-1">
                {kist && (
                  <button
                    type="button"
                    onClick={() => handlePresetChange("kist")}
                    className={`min-h-[40px] rounded-lg px-2 text-xs font-bold transition ${
                      preset === "kist"
                        ? "bg-[#064E3B] text-white shadow-sm"
                        : "text-slate-600 hover:text-[#0F172A]"
                    }`}
                  >
                    1 Kist ({formatINR(breakdown.cycleTotalDue)})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handlePresetChange("interest")}
                  className={`min-h-[40px] rounded-lg px-2 text-xs font-bold transition ${
                    preset === "interest"
                      ? "bg-[#064E3B] text-white shadow-sm"
                      : "text-slate-600 hover:text-[#0F172A]"
                  }`}
                >
                  Sirf Byaj
                </button>
                <button
                  type="button"
                  onClick={() => handlePresetChange("full_close")}
                  className={`min-h-[40px] rounded-lg px-2 text-xs font-bold transition ${
                    preset === "full_close"
                      ? "bg-[#064E3B] text-white shadow-sm"
                      : "text-slate-600 hover:text-[#0F172A]"
                  }`}
                >
                  Full Settle ✓
                </button>
                {!kist && (
                  <button
                    type="button"
                    onClick={() => {
                      setPreset("interest");
                      setInterestStr(String(breakdown.cycleInterestDue));
                      setPrincipalStr("0");
                    }}
                    className="min-h-[40px] rounded-lg px-2 text-xs font-bold text-slate-600 hover:text-[#0F172A]"
                  >
                    Reset
                  </button>
                )}
              </div>
            </div>

            {preset === "full_close" && (
              <div className="rounded-2xl border border-emerald-200 bg-emerald-50/70 p-3 text-xs text-[#064E3B]">
                <p className="flex items-center gap-1.5 font-bold">
                  <ShieldCheck className="h-4 w-4 text-[#10B981]" />
                  Ek Saath Full Settlement Option
                </p>
                <p className="mt-1 text-emerald-900/80">
                  Poora baaki Mool ({formatINR(borrower.remaining_principal)})
                  clear ho jayega aur account hamesha ke liye{" "}
                  <strong>Closed ✓</strong> mein save rahega. Neeche chunein ki
                  settlement par kitna Byaj lena hai:
                </p>
                <div className="mt-2 flex flex-wrap gap-1.5">
                  <button
                    type="button"
                    onClick={() => setInterestStr("0")}
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                      Number(interestStr) === 0
                        ? "bg-[#064E3B] text-white"
                        : "bg-white text-[#064E3B] ring-1 ring-emerald-200"
                    }`}
                  >
                    ₹0 (Sirf Mool)
                  </button>
                  <button
                    type="button"
                    onClick={() =>
                      setInterestStr(String(breakdown.cycleInterestDue))
                    }
                    className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                      Number(interestStr) === breakdown.cycleInterestDue
                        ? "bg-[#064E3B] text-white"
                        : "bg-white text-[#064E3B] ring-1 ring-emerald-200"
                    }`}
                  >
                    1 Cycle ({formatINR(breakdown.cycleInterestDue)})
                  </button>
                  {kist && kist.remainingInterestExpected > 0 && (
                    <button
                      type="button"
                      onClick={() =>
                        setInterestStr(String(kist.remainingInterestExpected))
                      }
                      className={`rounded-lg px-2.5 py-1 text-[11px] font-bold transition ${
                        Number(interestStr) === kist.remainingInterestExpected
                          ? "bg-[#064E3B] text-white"
                          : "bg-white text-[#064E3B] ring-1 ring-emerald-200"
                      }`}
                    >
                      Full Left Byaj ({formatINR(kist.remainingInterestExpected)})
                    </button>
                  )}
                </div>
              </div>
            )}

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wide text-slate-600">
                    Mool / Principal (₹)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setPrincipalStr(String(borrower.remaining_principal))
                    }
                    className="text-[11px] font-bold text-[#064E3B] hover:underline"
                  >
                    Full ({formatINR(borrower.remaining_principal)})
                  </button>
                </div>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  max={borrower.remaining_principal}
                  step="any"
                  value={principalStr}
                  onChange={(e) => setPrincipalStr(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-base font-bold text-[#0F172A] tabular-nums outline-none focus:border-[#064E3B] focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wide text-slate-600">
                    Byaj / Interest (₹)
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setInterestStr(String(breakdown.cycleInterestDue))
                    }
                    className="text-[11px] font-bold text-[#064E3B] hover:underline"
                  >
                    Cycle: {formatINR(breakdown.cycleInterestDue)}
                  </button>
                </div>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={interestStr}
                  onChange={(e) => setInterestStr(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-base font-bold text-[#064E3B] tabular-nums outline-none focus:border-[#064E3B] focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
                />
              </div>
            </div>

            {(breakdown.accruedPenalty > 0 ||
              borrower.daily_penalty_amount > 0) && (
              <div className="rounded-2xl border border-rose-200/80 bg-rose-50/50 p-3">
                <div className="mb-1 flex items-center justify-between">
                  <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-rose-800">
                    <AlertTriangle className="h-3.5 w-3.5 text-rose-600" />
                    Late Penalty (₹)
                  </label>
                  {breakdown.accruedPenalty > 0 && (
                    <button
                      type="button"
                      onClick={() => setPenaltyStr("0")}
                      className="text-[11px] font-bold text-rose-700 hover:underline"
                    >
                      Waive (₹0)
                    </button>
                  )}
                </div>
                <input
                  type="number"
                  inputMode="decimal"
                  min="0"
                  step="any"
                  value={penaltyStr}
                  onChange={(e) => setPenaltyStr(e.target.value)}
                  className="w-full rounded-xl border border-rose-200 bg-white px-3.5 py-2 text-sm font-bold text-rose-700 tabular-nums outline-none focus:border-rose-500"
                />
                {lateDays > 0 && (
                  <p className="mt-1 text-[11px] text-rose-700">
                    {lateDays} days late ×{" "}
                    {formatINR(borrower.daily_penalty_amount)}/day ={" "}
                    {formatINR(breakdown.accruedPenalty)}
                  </p>
                )}
              </div>
            )}

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                Payment Date
              </label>
              <input
                type="date"
                value={paymentDate}
                onChange={(e) => setPaymentDate(e.target.value)}
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-[#0F172A] outline-none focus:border-[#064E3B] focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
                required
              />
            </div>

            {projectedRemaining > 0 && (
              <label className="flex cursor-pointer items-start gap-3 rounded-2xl border border-emerald-200/70 bg-emerald-50/60 p-3.5">
                <input
                  type="checkbox"
                  checked={advanceDueDate}
                  onChange={(e) => setAdvanceDueDate(e.target.checked)}
                  className="mt-0.5 h-4 w-4 rounded border-emerald-400 text-[#064E3B] focus:ring-emerald-500"
                />
                <div className="text-xs">
                  <p className="flex items-center gap-1.5 font-bold text-[#064E3B]">
                    <CalendarArrowUp className="h-3.5 w-3.5 text-[#10B981]" />
                    Shift Next Due Date (+
                    {borrower.frequency === "weekly" ? "7 days" : "1 month"})
                  </p>
                  <p className="mt-0.5 text-slate-600">
                    {advanceDueDate
                      ? `${formatShortDate(
                          borrower.next_due_date
                        )} → ${formatShortDate(projectedNextDue)}`
                      : `Keeps due date at ${formatShortDate(
                          borrower.next_due_date
                        )}`}
                  </p>
                </div>
              </label>
            )}

            <div>
              <div className="mb-1 flex items-center justify-between">
                <label className="text-xs font-bold uppercase tracking-wide text-slate-600">
                  Payment Notes
                </label>
                <div className="flex gap-1.5">
                  {["UPI", "Cash", "Bank"].map((tag) => (
                    <button
                      key={tag}
                      type="button"
                      onClick={() => setNotes(`Received via ${tag}`)}
                      className="rounded-md bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-600 hover:bg-slate-200"
                    >
                      {tag}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Received via GPay / Cash"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-[#0F172A] outline-none focus:border-[#064E3B] focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>

            <div className="rounded-xl bg-slate-900 p-3.5 text-xs text-white">
              <div className="flex items-center justify-between">
                <span className="text-slate-300">
                  {projectedRemaining === 0
                    ? "Total Settlement Amount"
                    : "Total Recording Now"}
                </span>
                <span className="text-base font-extrabold text-emerald-400 tabular-nums">
                  {formatINR(totalPayment)}
                </span>
              </div>
              <div className="mt-1 flex items-center justify-between text-[11px] text-slate-400 tabular-nums">
                <span>Split</span>
                <span>
                  Mool {formatINR(principalAmt)} + Byaj {formatINR(interestAmt)}
                  {penaltyAmt > 0 ? ` + Pen ${formatINR(penaltyAmt)}` : ""}
                </span>
              </div>
              <div className="mt-1.5 flex items-center justify-between border-t border-slate-800 pt-1.5 text-slate-300">
                <span>Account Status After</span>
                <span className="font-bold text-white tabular-nums">
                  {projectedRemaining === 0
                    ? "✓ Account Closed (Settled)"
                    : `Baaki Mool: ${formatINR(projectedRemaining)}`}
                </span>
              </div>
            </div>
          </div>

          <div className="mt-5 flex gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] flex-1 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700 hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="inline-flex min-h-[46px] flex-[1.7] items-center justify-center gap-2 rounded-xl bg-[#064E3B] text-sm font-bold text-white shadow-sm transition hover:bg-[#047857] disabled:opacity-60"
            >
              <CheckCircle2 className="h-4 w-4 text-emerald-300" />
              {submitting
                ? "Recording..."
                : projectedRemaining === 0
                  ? "Confirm Full Settlement ✓"
                  : "Confirm Payment"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
