"use client";

import { useEffect, useState } from "react";
import {
  addFrequencyToDate,
  calculateRecurringInterestFromValues,
  formatINR,
  getNextDateForWeekday,
  getTodayISO,
  getWeekdayInfo,
  WEEKDAYS,
} from "@/lib/calculations";
import {
  Borrower,
  BorrowerFormValues,
  CollectionFrequency,
  InterestType,
} from "@/types/khaata";
import { AlertTriangle, Calculator, Sparkles, X } from "lucide-react";

interface BorrowerFormModalProps {
  isOpen: boolean;
  editingBorrower: Borrower | null;
  onClose: () => void;
  onSave: (values: BorrowerFormValues) => Promise<void>;
}

export function BorrowerFormModal({
  isOpen,
  editingBorrower,
  onClose,
  onSave,
}: BorrowerFormModalProps) {
  const today = getTodayISO();

  const [name, setName] = useState("");
  const [phone, setPhone] = useState("");
  const [principalStr, setPrincipalStr] = useState("");
  const [interestType, setInterestType] = useState<InterestType>("fixed");
  const [rateStr, setRateStr] = useState("3");
  const [fixedStr, setFixedStr] = useState("");
  const [dailyPenaltyStr, setDailyPenaltyStr] = useState("0");
  const [frequency, setFrequency] = useState<CollectionFrequency>("weekly");
  const [startDate, setStartDate] = useState(today);
  const [nextDueDate, setNextDueDate] = useState(
    addFrequencyToDate(today, "weekly")
  );
  const [dueDateManuallyEdited, setDueDateManuallyEdited] = useState(false);
  const [notes, setNotes] = useState("");
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    if (!isOpen) return;
    setError(null);
    setSubmitting(false);

    if (editingBorrower) {
      setName(editingBorrower.name);
      setPhone(editingBorrower.phone);
      setPrincipalStr(String(editingBorrower.principal_amount));
      setInterestType(editingBorrower.interest_type);
      setRateStr(String(editingBorrower.interest_rate));
      setFixedStr(String(editingBorrower.fixed_interest_amount));
      setDailyPenaltyStr(String(editingBorrower.daily_penalty_amount || 0));
      setFrequency(editingBorrower.frequency);
      setStartDate(editingBorrower.start_date);
      setNextDueDate(editingBorrower.next_due_date);
      setDueDateManuallyEdited(true);
      setNotes(editingBorrower.notes || "");
    } else {
      const freshToday = getTodayISO();
      setName("");
      setPhone("");
      setPrincipalStr("");
      setInterestType("fixed");
      setRateStr("3");
      setFixedStr("");
      setDailyPenaltyStr("0");
      setFrequency("weekly");
      setStartDate(freshToday);
      setNextDueDate(addFrequencyToDate(freshToday, "weekly"));
      setDueDateManuallyEdited(false);
      setNotes("");
    }
  }, [isOpen, editingBorrower]);

  if (!isOpen) return null;

  const principalNum = Math.max(0, parseFloat(principalStr) || 0);
  const rateNum = Math.max(0, parseFloat(rateStr) || 0);
  const fixedNum = Math.max(0, parseFloat(fixedStr) || 0);
  const penaltyNum = Math.max(0, parseFloat(dailyPenaltyStr) || 0);

  const computedInterest = calculateRecurringInterestFromValues({
    principal: principalNum,
    interestType,
    interestRate: rateNum,
    fixedInterestAmount: fixedNum,
  });

  const effectiveRate =
    principalNum > 0
      ? Math.round((computedInterest / principalNum) * 10000) / 100
      : 0;

  const handleStartDateChange = (val: string) => {
    setStartDate(val);
    if (!dueDateManuallyEdited && val) {
      setNextDueDate(addFrequencyToDate(val, frequency));
    }
  };

  const handleFrequencyChange = (freq: CollectionFrequency) => {
    setFrequency(freq);
    if (!dueDateManuallyEdited && startDate) {
      setNextDueDate(addFrequencyToDate(startDate, freq));
    }
  };

  const selectedWeekday = getWeekdayInfo(nextDueDate);

  const handleSelectWeekday = (dayIndex: number) => {
    setDueDateManuallyEdited(true);
    setNextDueDate(getNextDateForWeekday(dayIndex, startDate || today));
  };

  const handleAutoSyncDueDate = () => {
    setDueDateManuallyEdited(false);
    if (startDate) {
      setNextDueDate(addFrequencyToDate(startDate, frequency));
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);

    if (!name.trim()) {
      setError("Please enter borrower name.");
      return;
    }
    const phoneDigits = phone.replace(/[^\d]/g, "");
    if (phoneDigits.length < 10) {
      setError("Please enter a valid 10-digit mobile number.");
      return;
    }
    if (principalNum <= 0) {
      setError("Please enter principal amount greater than ₹0.");
      return;
    }
    if (!startDate || !nextDueDate) {
      setError("Please select both Start Date and Next Due Date.");
      return;
    }

    const finalRate =
      interestType === "rate"
        ? rateNum
        : principalNum > 0
          ? Math.round((fixedNum / principalNum) * 10000) / 100
          : 0;
    const finalFixed =
      interestType === "fixed" ? fixedNum : computedInterest;

    try {
      setSubmitting(true);
      await onSave({
        name: name.trim(),
        phone: phone.trim(),
        principal_amount: principalNum,
        interest_type: interestType,
        interest_rate: finalRate,
        fixed_interest_amount: finalFixed,
        daily_penalty_amount: penaltyNum,
        frequency,
        start_date: startDate,
        next_due_date: nextDueDate,
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to save borrower record."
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
      aria-labelledby="borrower-form-title"
    >
      <div className="flex max-h-[92vh] w-full max-w-lg flex-col overflow-hidden rounded-t-3xl bg-white shadow-2xl sm:rounded-2xl">
        <div className="flex items-center justify-between border-b border-slate-100 px-5 py-4">
          <div>
            <h2
              id="borrower-form-title"
              className="text-lg font-extrabold text-[#0F172A]"
            >
              {editingBorrower ? "Edit Borrower" : "Add New Borrower"}
            </h2>
            <p className="text-xs text-slate-500">
              {editingBorrower
                ? "Update loan terms, fixed extra, or late penalty"
                : "नया उधार खाता — हमेशा के लिए सेव रहेगा"}
            </p>
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close form"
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

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Name (नाम) *
                </label>
                <input
                  type="text"
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  placeholder="e.g. Mahendra"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-[#0F172A] outline-none transition focus:border-[#064E3B] focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
                  required
                />
              </div>
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Mobile Number *
                </label>
                <input
                  type="tel"
                  inputMode="numeric"
                  value={phone}
                  onChange={(e) => setPhone(e.target.value)}
                  placeholder="e.g. 9876543210"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-[#0F172A] tabular-nums outline-none transition focus:border-[#064E3B] focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
                  required
                />
              </div>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Principal (कितने दिए ₹) *
                </label>
                <input
                  type="number"
                  inputMode="decimal"
                  min="1"
                  step="any"
                  value={principalStr}
                  onChange={(e) => setPrincipalStr(e.target.value)}
                  placeholder="e.g. 5000"
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-bold text-[#0F172A] tabular-nums outline-none transition focus:border-[#064E3B] focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
                  required
                />
              </div>

              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Collection Cycle
                </label>
                <div className="grid grid-cols-2 gap-1.5 rounded-xl bg-slate-100 p-1">
                  {(
                    [
                      { id: "weekly", label: "Weekly" },
                      { id: "monthly", label: "Monthly" },
                    ] as const
                  ).map((freq) => (
                    <button
                      key={freq.id}
                      type="button"
                      onClick={() => handleFrequencyChange(freq.id)}
                      className={`min-h-[38px] rounded-lg text-xs font-bold transition ${
                        frequency === freq.id
                          ? "bg-[#064E3B] text-white shadow-sm"
                          : "text-slate-600 hover:text-[#0F172A]"
                      }`}
                    >
                      {freq.label}
                    </button>
                  ))}
                </div>
              </div>
            </div>

            {/* Extra / Interest Mode */}
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/60 p-3.5">
              <div className="mb-2.5 flex items-center justify-between gap-2">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
                  Byaj / Extra (ऊपर का पैसा)
                </span>
                <div className="inline-flex rounded-lg bg-slate-200/80 p-0.5">
                  <button
                    type="button"
                    onClick={() => setInterestType("fixed")}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                      interestType === "fixed"
                        ? "bg-white text-[#064E3B] shadow-sm"
                        : "text-slate-600"
                    }`}
                  >
                    Fixed Extra (₹)
                  </button>
                  <button
                    type="button"
                    onClick={() => setInterestType("rate")}
                    className={`rounded-md px-2.5 py-1 text-[11px] font-bold transition ${
                      interestType === "rate"
                        ? "bg-white text-[#064E3B] shadow-sm"
                        : "text-slate-600"
                    }`}
                  >
                    Rate (%)
                  </button>
                </div>
              </div>

              {interestType === "fixed" ? (
                <div>
                  <div className="mb-1 flex items-center justify-between">
                    <label className="text-xs font-semibold text-slate-600">
                      Fixed Amount (₹ per{" "}
                      {frequency === "weekly" ? "week" : "month"})
                    </label>
                    <div className="flex gap-1">
                      {[500, 1000].map((amt) => (
                        <button
                          key={amt}
                          type="button"
                          onClick={() => setFixedStr(String(amt))}
                          className="rounded-md bg-white px-2 py-0.5 text-[11px] font-bold text-[#064E3B] ring-1 ring-slate-200 hover:bg-emerald-50"
                        >
                          ₹{amt}
                        </button>
                      ))}
                    </div>
                  </div>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="any"
                    value={fixedStr}
                    onChange={(e) => setFixedStr(e.target.value)}
                    placeholder="e.g. 500 ya 1000"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-bold text-[#0F172A] tabular-nums outline-none focus:border-[#064E3B] focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              ) : (
                <div>
                  <label className="mb-1 block text-xs font-semibold text-slate-600">
                    Interest Rate (% per{" "}
                    {frequency === "weekly" ? "week" : "month"})
                  </label>
                  <input
                    type="number"
                    inputMode="decimal"
                    min="0"
                    step="0.1"
                    value={rateStr}
                    onChange={(e) => setRateStr(e.target.value)}
                    placeholder="3"
                    className="w-full rounded-xl border border-slate-200 bg-white px-3.5 py-2.5 text-sm font-bold text-[#0F172A] tabular-nums outline-none focus:border-[#064E3B] focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>
              )}

              <div className="mt-3 flex items-center justify-between rounded-xl bg-emerald-50 px-3 py-2.5 text-xs">
                <span className="flex items-center gap-1.5 font-semibold text-[#064E3B]">
                  <Calculator className="h-3.5 w-3.5 text-[#10B981]" />
                  Har {frequency === "weekly" ? "Hafte" : "Mahine"} Lena Hai
                </span>
                <span className="font-extrabold text-[#064E3B] tabular-nums">
                  {formatINR(computedInterest)}{" "}
                  <span className="font-semibold text-emerald-700/80">
                    ({effectiveRate}%)
                  </span>
                </span>
              </div>
            </div>

            {/* Daily Late Penalty */}
            <div className="rounded-2xl border border-amber-200/80 bg-amber-50/50 p-3.5">
              <div className="mb-1.5 flex items-center justify-between gap-2">
                <label className="flex items-center gap-1.5 text-xs font-bold uppercase tracking-wide text-amber-900">
                  <AlertTriangle className="h-3.5 w-3.5 text-amber-600" />
                  Late Penalty (लेट होने पर ₹/दिन)
                </label>
                <div className="flex gap-1">
                  {[0, 50, 60, 100].map((amt) => (
                    <button
                      key={amt}
                      type="button"
                      onClick={() => setDailyPenaltyStr(String(amt))}
                      className={`rounded-md px-2 py-0.5 text-[11px] font-bold transition ${
                        Number(dailyPenaltyStr) === amt
                          ? "bg-amber-600 text-white"
                          : "bg-white text-amber-900 ring-1 ring-amber-200"
                      }`}
                    >
                      ₹{amt}
                    </button>
                  ))}
                </div>
              </div>
              <input
                type="number"
                inputMode="decimal"
                min="0"
                step="any"
                value={dailyPenaltyStr}
                onChange={(e) => setDailyPenaltyStr(e.target.value)}
                placeholder="e.g. 50, 60, 100"
                className="w-full rounded-xl border border-amber-200 bg-white px-3.5 py-2 text-sm font-bold text-[#0F172A] tabular-nums outline-none focus:border-amber-600"
              />
              <p className="mt-1.5 text-[11px] text-amber-800/90">
                {penaltyNum > 0
                  ? `Late hone par har din ${formatINR(
                      penaltyNum
                    )} automatic judega (2 din late = ${formatINR(
                      penaltyNum * 2
                    )}).`
                  : "Agar late penalty rakhni ho toh ₹50, ₹60 ya ₹100 select karein."}
              </p>
            </div>

            {/* Collection Day Quick Picker (Mon - Sun) */}
            <div className="rounded-2xl border border-slate-200/80 bg-slate-50/70 p-3">
              <div className="mb-2 flex items-center justify-between">
                <span className="text-xs font-bold uppercase tracking-wide text-slate-600">
                  Collection Day (किस दिन वसूली)
                </span>
                <span className="text-[11px] font-bold text-[#064E3B]">
                  {selectedWeekday.full}
                </span>
              </div>
              <div className="grid grid-cols-7 gap-1">
                {WEEKDAYS.map((day) => {
                  const isActive = selectedWeekday.key === day.key;
                  return (
                    <button
                      key={day.key}
                      type="button"
                      onClick={() => handleSelectWeekday(day.dayIndex)}
                      className={`min-h-[36px] rounded-lg text-[11px] font-bold transition ${
                        isActive
                          ? "bg-[#064E3B] text-white shadow-sm"
                          : "border border-slate-200 bg-white text-slate-600 hover:bg-slate-100"
                      }`}
                    >
                      {day.short}
                    </button>
                  );
                })}
              </div>
            </div>

            {/* Dates */}
            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                  Start Date (शुरुआत)
                </label>
                <input
                  type="date"
                  value={startDate}
                  onChange={(e) => handleStartDateChange(e.target.value)}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-[#0F172A] outline-none focus:border-[#064E3B] focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
                  required
                />
              </div>

              <div>
                <div className="mb-1 flex items-center justify-between">
                  <label className="text-xs font-bold uppercase tracking-wide text-slate-600">
                    Next Due Date
                  </label>
                  <button
                    type="button"
                    onClick={handleAutoSyncDueDate}
                    className="inline-flex items-center gap-1 text-[11px] font-bold text-[#064E3B] hover:underline"
                  >
                    <Sparkles className="h-3 w-3" />
                    Auto (+{frequency === "weekly" ? "7d" : "1m"})
                  </button>
                </div>
                <input
                  type="date"
                  value={nextDueDate}
                  onChange={(e) => {
                    setDueDateManuallyEdited(true);
                    setNextDueDate(e.target.value);
                  }}
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-[#0F172A] outline-none focus:border-[#064E3B] focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
                  required
                />
              </div>
            </div>

            <div>
              <label className="mb-1 block text-xs font-bold uppercase tracking-wide text-slate-600">
                Notes (दुकान / पहचान)
              </label>
              <input
                type="text"
                value={notes}
                onChange={(e) => setNotes(e.target.value)}
                placeholder="e.g. Kirana Store, Main Market"
                className="w-full rounded-xl border border-slate-200 bg-slate-50/70 px-3.5 py-2.5 text-sm font-medium text-[#0F172A] outline-none focus:border-[#064E3B] focus:bg-white focus:ring-2 focus:ring-emerald-500/20"
              />
            </div>
          </div>

          <div className="mt-6 flex gap-2.5 border-t border-slate-100 pt-4">
            <button
              type="button"
              onClick={onClose}
              className="min-h-[46px] flex-1 rounded-xl border border-slate-200 bg-white text-sm font-bold text-slate-700 transition hover:bg-slate-50"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-[46px] flex-[1.6] rounded-xl bg-[#064E3B] text-sm font-bold text-white shadow-sm transition hover:bg-[#047857] disabled:opacity-60"
            >
              {submitting
                ? "Saving..."
                : editingBorrower
                  ? "Save Changes"
                  : "Save Borrower"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
