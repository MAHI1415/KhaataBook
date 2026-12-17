"use client";

import { useEffect } from "react";
import {
  calculateDailyForecasts,
  calculateDashboardSummary,
  DEFAULT_COLLECTOR_NAME,
  formatINR,
  formatShortDate,
  getBorrowerBadgeInfo,
  getBorrowerCycleBreakdown,
  getTodayISO,
  getWeekdayInfo,
  getWeekdayKey,
  parseISODate,
  parseKistPlan,
  stripKistTag,
  WEEKDAYS,
} from "@/lib/calculations";
import { Borrower, Transaction, WeekdayKey } from "@/types/khaata";
import { Download, Printer, X } from "lucide-react";

export type PdfScope =
  | { type: "person"; borrower: Borrower; transactions: Transaction[] }
  | { type: "day"; dayKey: WeekdayKey; borrowers: Borrower[]; transactions: Transaction[] }
  | { type: "all"; borrowers: Borrower[]; transactions: Transaction[] };

interface PdfReportModalProps {
  scope: PdfScope | null;
  collectorName?: string;
  onClose: () => void;
}

function miniDate(dateStr: string): string {
  const d = parseISODate(dateStr);
  const dd = String(d.getDate()).padStart(2, "0");
  const mm = String(d.getMonth() + 1).padStart(2, "0");
  const yy = String(d.getFullYear()).slice(-2);
  return `${dd}/${mm}/${yy}`;
}

export function PdfReportModal({
  scope,
  collectorName = DEFAULT_COLLECTOR_NAME,
  onClose,
}: PdfReportModalProps) {
  useEffect(() => {
    if (!scope) return;
    document.body.classList.add("pdf-printing-active");
    return () => {
      document.body.classList.remove("pdf-printing-active");
    };
  }, [scope]);

  if (!scope) return null;

  const todayISO = getTodayISO();

  const handlePrintPdf = () => {
    window.print();
  };

  const renderRegisterRows = (
    list: Borrower[],
    txs: Transaction[],
    heading: string
  ) => {
    const kistCols = [1, 2, 3, 4, 5, 6, 7, 8, 9, 10];
    const txByBorrower = new Map<string, Transaction[]>();
    for (const tx of txs) {
      if (tx.type === "disbursement") continue;
      const arr = txByBorrower.get(tx.borrower_id) || [];
      arr.push(tx);
      txByBorrower.set(tx.borrower_id, arr);
    }
    for (const [id, arr] of txByBorrower.entries()) {
      arr.sort((a, b) => a.payment_date.localeCompare(b.payment_date));
      txByBorrower.set(id, arr);
    }

    let sumPrincipal = 0;
    let sumRemaining = 0;
    let sumCollected = 0;
    for (const b of list) {
      sumPrincipal += b.principal_amount;
      sumRemaining += b.remaining_principal;
      sumCollected +=
        b.total_principal_collected +
        b.total_interest_collected +
        (b.total_penalty_collected || 0);
    }

    return (
      <div className="mb-6 break-inside-avoid-page">
        <div className="mb-2 flex items-center justify-between rounded-lg bg-[#064E3B] px-3 py-2 text-white">
          <span className="text-xs font-extrabold">{heading}</span>
          <span className="text-[11px] font-semibold tabular-nums">
            {list.length} Log • Diya: {formatINR(sumPrincipal)} • Mila:{" "}
            {formatINR(sumCollected)} • Baaki: {formatINR(sumRemaining)}
          </span>
        </div>

        <div className="overflow-x-auto">
          <table className="w-full border-collapse border border-slate-300 text-[10px]">
            <thead>
              <tr className="bg-slate-100 text-left font-extrabold text-slate-700">
                <th className="border border-slate-300 px-1.5 py-1.5 text-center">
                  क्र.
                </th>
                <th className="border border-slate-300 px-2 py-1.5">नाम</th>
                <th className="border border-slate-300 px-1.5 py-1.5">मो.</th>
                <th className="border border-slate-300 px-1.5 py-1.5">Amount</th>
                {kistCols.map((n) => (
                  <th
                    key={n}
                    className="border border-slate-300 px-1 py-1.5 text-center"
                  >
                    {n}
                  </th>
                ))}
                <th className="border border-slate-300 px-1.5 py-1.5 text-right">
                  बाकी
                </th>
                <th className="border border-slate-300 px-1.5 py-1.5 text-center">
                  Status
                </th>
              </tr>
            </thead>
            <tbody>
              {list.map((b, idx) => {
                const payments = txByBorrower.get(b.id) || [];
                const badge = getBorrowerBadgeInfo(b, todayISO);
                const isSettled = b.remaining_principal <= 0;
                return (
                  <tr
                    key={b.id}
                    className={isSettled ? "bg-emerald-50/40" : "bg-white"}
                  >
                    <td className="border border-slate-300 px-1.5 py-1.5 text-center font-bold tabular-nums">
                      {idx + 1}
                    </td>
                    <td className="border border-slate-300 px-2 py-1.5 font-bold">
                      {b.name}
                    </td>
                    <td className="border border-slate-300 px-1.5 py-1.5 tabular-nums">
                      {b.phone || "—"}
                    </td>
                    <td className="border border-slate-300 px-1.5 py-1.5 tabular-nums">
                      <div className="font-bold">
                        {formatINR(b.principal_amount)}
                      </div>
                      <div className="text-[9px] text-slate-500">
                        {miniDate(b.start_date)}
                      </div>
                    </td>
                    {kistCols.map((c, cIdx) => {
                      const tx = payments[cIdx];
                      return (
                        <td
                          key={c}
                          className="border border-slate-300 px-1 py-1 text-center tabular-nums"
                        >
                          {tx ? (
                            <div>
                              <div className="font-bold text-[#064E3B]">
                                {tx.amount}
                              </div>
                              <div className="text-[8px] text-slate-500">
                                {miniDate(tx.payment_date)}
                              </div>
                            </div>
                          ) : (
                            <span className="text-slate-300">—</span>
                          )}
                        </td>
                      );
                    })}
                    <td className="border border-slate-300 px-1.5 py-1.5 text-right font-bold tabular-nums">
                      {formatINR(b.remaining_principal)}
                    </td>
                    <td className="border border-slate-300 px-1.5 py-1.5 text-center font-bold">
                      {isSettled ? "Close ✓" : badge.label}
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      </div>
    );
  };

  return (
    <div
      id="khaata-pdf-portal"
      className="fixed inset-0 z-[70] flex flex-col bg-slate-900/75 backdrop-blur-sm"
      role="dialog"
      aria-modal="true"
    >
      {/* Top Action Bar (hidden when printing to PDF) */}
      <div className="no-print flex items-center justify-between gap-2 border-b border-slate-700 bg-slate-900 px-4 py-3 text-white">
        <div>
          <p className="text-sm font-extrabold">PDF Report Ready</p>
          <p className="text-[11px] text-slate-300">
            &quot;Save PDF&quot; दबाकर अपने फोन में PDF सेव करें
          </p>
        </div>
        <div className="flex items-center gap-2">
          <button
            type="button"
            onClick={handlePrintPdf}
            className="inline-flex min-h-[40px] items-center gap-1.5 rounded-xl bg-[#10B981] px-4 text-xs font-extrabold text-[#022C22] hover:bg-emerald-400"
          >
            <Download className="h-4 w-4" />
            Save / Download PDF
          </button>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close PDF preview"
            className="flex h-10 w-10 items-center justify-center rounded-xl bg-slate-800 text-slate-200 hover:bg-slate-700"
          >
            <X className="h-5 w-5" />
          </button>
        </div>
      </div>

      {/* Scrollable A4 Preview */}
      <div className="pdf-print-sheet flex-1 overflow-y-auto bg-slate-200 p-3 sm:p-6">
        <div className="mx-auto max-w-4xl rounded-2xl bg-white p-5 text-[#0F172A] shadow-xl sm:p-8">
          {/* Document Header */}
          <div className="mb-5 flex flex-wrap items-start justify-between gap-3 border-b-2 border-[#064E3B] pb-4">
            <div>
              <h1 className="text-xl font-extrabold text-[#064E3B]">
                KhaataBook — हिसाब-किताब रिपोर्ट
              </h1>
              <p className="mt-0.5 text-xs font-semibold text-slate-600">
                कलेक्शन: {collectorName} • रिपोर्ट तारीख:{" "}
                {formatShortDate(todayISO)}
              </p>
            </div>
            <div className="no-print">
              <button
                type="button"
                onClick={handlePrintPdf}
                className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3 py-1.5 text-xs font-bold text-[#064E3B]"
              >
                <Printer className="h-3.5 w-3.5" />
                Save as PDF
              </button>
            </div>
          </div>

          {/* 1. PERSON PDF */}
          {scope.type === "person" && (() => {
            const b = scope.borrower;
            const txs = [...scope.transactions].sort((a, z) =>
              a.payment_date.localeCompare(z.payment_date)
            );
            const payments = txs.filter((t) => t.type !== "disbursement");
            const kist = parseKistPlan(b);
            const bd = getBorrowerCycleBreakdown(b, todayISO);
            const dueDay = getWeekdayInfo(b.next_due_date);
            const cleanNotes = stripKistTag(b.notes);
            const totalCollected =
              b.total_principal_collected +
              b.total_interest_collected +
              (b.total_penalty_collected || 0);

            return (
              <div className="space-y-5">
                <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl bg-slate-50 p-4 border border-slate-200">
                  <div>
                    <h2 className="text-lg font-extrabold text-[#0F172A]">
                      {b.name}
                    </h2>
                    <p className="text-xs font-semibold text-slate-600 tabular-nums">
                      मोबाइल: {b.phone || "—"} • वार: {dueDay.full} (
                      {b.frequency})
                      {cleanNotes ? ` • ${cleanNotes}` : ""}
                    </p>
                  </div>
                  <span className="rounded-full bg-[#064E3B] px-3 py-1 text-xs font-bold text-white">
                    {b.remaining_principal <= 0
                      ? "खाता बंद (Closed ✓)"
                      : `Next Due: ${formatShortDate(b.next_due_date)}`}
                  </span>
                </div>

                {/* 4 Summary Boxes */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="text-[10px] font-bold uppercase text-slate-500">
                      दिया हुआ मूल
                    </p>
                    <p className="mt-1 text-base font-extrabold tabular-nums">
                      {formatINR(b.principal_amount)}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      {formatShortDate(b.start_date)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                    <p className="text-[10px] font-bold uppercase text-[#064E3B]">
                      अभी तक मिला
                    </p>
                    <p className="mt-1 text-base font-extrabold text-[#064E3B] tabular-nums">
                      {formatINR(totalCollected)}
                    </p>
                    <p className="text-[10px] text-emerald-800 tabular-nums">
                      M: {formatINR(b.total_principal_collected)} • B:{" "}
                      {formatINR(b.total_interest_collected)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                    <p className="text-[10px] font-bold uppercase text-amber-900">
                      अभी बाकी है
                    </p>
                    <p className="mt-1 text-base font-extrabold text-amber-900 tabular-nums">
                      {kist
                        ? formatINR(kist.totalRemainingPayable + bd.accruedPenalty)
                        : formatINR(b.remaining_principal)}
                    </p>
                    <p className="text-[10px] text-amber-800 tabular-nums">
                      मूल बाकी: {formatINR(b.remaining_principal)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="text-[10px] font-bold uppercase text-slate-500">
                      हर किस्त / ब्याज
                    </p>
                    <p className="mt-1 text-base font-extrabold tabular-nums">
                      {b.remaining_principal <= 0
                        ? "₹0"
                        : formatINR(bd.cycleTotalDue)}
                    </p>
                    <p className="text-[10px] text-slate-500 tabular-nums">
                      M: {formatINR(bd.cyclePrincipalDue)} • B:{" "}
                      {formatINR(bd.cycleInterestDue)}
                    </p>
                  </div>
                </div>

                {/* 1-10 Kist Grid */}
                {kist && (
                  <div>
                    <h3 className="mb-2 text-xs font-extrabold uppercase text-slate-600">
                      1 – {kist.totalInstallments} किस्त चार्ट (
                      {payments.length}/{kist.totalInstallments} जमा)
                    </h3>
                    <div className="grid grid-cols-5 gap-2">
                      {Array.from(
                        { length: kist.totalInstallments },
                        (_, i) => i
                      ).map((idx) => {
                        const tx = payments[idx];
                        return (
                          <div
                            key={idx}
                            className={`rounded-lg border p-2 text-center text-xs tabular-nums ${
                              tx
                                ? "border-emerald-300 bg-emerald-50/70"
                                : "border-slate-200 bg-slate-50"
                            }`}
                          >
                            <div className="text-[10px] font-bold text-slate-500">
                              Kist {idx + 1}
                            </div>
                            <div className="font-extrabold text-[#064E3B]">
                              {tx ? formatINR(tx.amount) : "—"}
                            </div>
                            <div className="text-[9px] text-slate-500">
                              {tx ? miniDate(tx.payment_date) : "बाकी"}
                            </div>
                          </div>
                        );
                      })}
                    </div>
                  </div>
                )}

                {/* Transaction History Table */}
                <div>
                  <h3 className="mb-2 text-xs font-extrabold uppercase text-slate-600">
                    पूरी पेमेंट हिस्ट्री ({txs.length})
                  </h3>
                  <table className="w-full border-collapse border border-slate-300 text-xs">
                    <thead>
                      <tr className="bg-slate-100 text-left font-bold">
                        <th className="border border-slate-300 px-2.5 py-2">
                          तारीख
                        </th>
                        <th className="border border-slate-300 px-2.5 py-2">
                          विवरण
                        </th>
                        <th className="border border-slate-300 px-2.5 py-2 text-right">
                          मूल (M)
                        </th>
                        <th className="border border-slate-300 px-2.5 py-2 text-right">
                          ब्याज (B)
                        </th>
                        <th className="border border-slate-300 px-2.5 py-2 text-right">
                          कुल राशि
                        </th>
                        <th className="border border-slate-300 px-2.5 py-2">
                          नोट्स
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {txs.map((tx) => {
                        const isD = tx.type === "disbursement";
                        return (
                          <tr key={tx.id}>
                            <td className="border border-slate-300 px-2.5 py-1.5 tabular-nums">
                              {formatShortDate(tx.payment_date)}
                            </td>
                            <td className="border border-slate-300 px-2.5 py-1.5 font-semibold">
                              {isD
                                ? "लोन दिया"
                                : tx.type === "both"
                                  ? "किस्त (मूल + ब्याज)"
                                  : tx.type === "principal"
                                    ? "मूल जमा"
                                    : "ब्याज जमा"}
                            </td>
                            <td className="border border-slate-300 px-2.5 py-1.5 text-right tabular-nums">
                              {isD ? "—" : formatINR(tx.principal_amount)}
                            </td>
                            <td className="border border-slate-300 px-2.5 py-1.5 text-right tabular-nums">
                              {isD ? "—" : formatINR(tx.interest_amount)}
                            </td>
                            <td className="border border-slate-300 px-2.5 py-1.5 text-right font-extrabold tabular-nums">
                              {formatINR(tx.amount)}
                            </td>
                            <td className="border border-slate-300 px-2.5 py-1.5 text-slate-600">
                              {tx.notes || "—"}
                            </td>
                          </tr>
                        );
                      })}
                    </tbody>
                  </table>
                </div>
              </div>
            );
          })()}

          {/* 2. SINGLE DAY / WEEKDAY PDF */}
          {scope.type === "day" && (() => {
            const wd =
              WEEKDAYS.find((w) => w.key === scope.dayKey) || WEEKDAYS[0];
            const list = scope.borrowers.filter(
              (b) => getWeekdayKey(b.next_due_date) === scope.dayKey
            );
            return renderRegisterRows(
              list,
              scope.transactions,
              `${wd.full} रजिस्टर शीट`
            );
          })()}

          {/* 3. ALL BORROWERS / FULL WEEK PDF */}
          {scope.type === "all" && (() => {
            const summary = calculateDashboardSummary(scope.borrowers, todayISO);
            const forecasts = calculateDailyForecasts(scope.borrowers, todayISO);
            return (
              <div className="space-y-5">
                {/* Overall 4 KPIs */}
                <div className="grid grid-cols-2 gap-3 sm:grid-cols-4">
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="text-[10px] font-bold uppercase text-slate-500">
                      कुल दिया मूलधन
                    </p>
                    <p className="mt-1 text-base font-extrabold tabular-nums">
                      {formatINR(summary.totalPrincipalLent)}
                    </p>
                    <p className="text-[10px] text-slate-500">
                      बाकी मूल: {formatINR(summary.totalRemainingPrincipal)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-emerald-200 bg-emerald-50/60 p-3">
                    <p className="text-[10px] font-bold uppercase text-[#064E3B]">
                      कुल वसूली (M+B)
                    </p>
                    <p className="mt-1 text-base font-extrabold text-[#064E3B] tabular-nums">
                      {formatINR(summary.totalCollectedSoFar)}
                    </p>
                    <p className="text-[10px] text-emerald-800 tabular-nums">
                      M: {formatINR(summary.totalPrincipalCollected)} • B:{" "}
                      {formatINR(summary.totalInterestCollected)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-slate-200 p-3">
                    <p className="text-[10px] font-bold uppercase text-slate-500">
                      हफ्ते में आने वाला
                    </p>
                    <p className="mt-1 text-base font-extrabold tabular-nums">
                      {formatINR(summary.expectedCycleTotal)}
                    </p>
                    <p className="text-[10px] text-slate-500 tabular-nums">
                      M: {formatINR(summary.expectedCyclePrincipal)} • B:{" "}
                      {formatINR(summary.expectedCycleInterest)}
                    </p>
                  </div>
                  <div className="rounded-xl border border-amber-200 bg-amber-50/60 p-3">
                    <p className="text-[10px] font-bold uppercase text-amber-900">
                      कुल खाते
                    </p>
                    <p className="mt-1 text-base font-extrabold text-amber-900 tabular-nums">
                      {scope.borrowers.length} खाते
                    </p>
                    <p className="text-[10px] text-amber-800">
                      {summary.activeCount} Active • {summary.settledCount}{" "}
                      Closed
                    </p>
                  </div>
                </div>

                {/* 7-Day Forecast Summary Table */}
                <div>
                  <h3 className="mb-2 text-xs font-extrabold uppercase text-slate-600">
                    सोमवार से रविवार — हर दिन आने वाला पैसा
                  </h3>
                  <table className="w-full border-collapse border border-slate-300 text-xs">
                    <thead>
                      <tr className="bg-slate-100 font-bold">
                        <th className="border border-slate-300 px-2.5 py-1.5 text-left">
                          दिन
                        </th>
                        <th className="border border-slate-300 px-2.5 py-1.5 text-center">
                          लोग
                        </th>
                        <th className="border border-slate-300 px-2.5 py-1.5 text-right">
                          मूल (Mool)
                        </th>
                        <th className="border border-slate-300 px-2.5 py-1.5 text-right">
                          ब्याज (Byaj)
                        </th>
                        <th className="border border-slate-300 px-2.5 py-1.5 text-right">
                          कुल राशि
                        </th>
                      </tr>
                    </thead>
                    <tbody>
                      {forecasts.map((fc) => (
                        <tr key={fc.key}>
                          <td className="border border-slate-300 px-2.5 py-1.5 font-bold">
                            {fc.full}
                          </td>
                          <td className="border border-slate-300 px-2.5 py-1.5 text-center tabular-nums">
                            {fc.borrowerCount}
                          </td>
                          <td className="border border-slate-300 px-2.5 py-1.5 text-right tabular-nums">
                            {formatINR(fc.expectedPrincipal)}
                          </td>
                          <td className="border border-slate-300 px-2.5 py-1.5 text-right tabular-nums">
                            {formatINR(fc.expectedInterest)}
                          </td>
                          <td className="border border-slate-300 px-2.5 py-1.5 text-right font-extrabold text-[#064E3B] tabular-nums">
                            {formatINR(fc.expectedTotal)}
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>

                {/* Day-by-Day Full Register Sheets */}
                {WEEKDAYS.map((wd) => {
                  const dayList = scope.borrowers.filter(
                    (b) => getWeekdayKey(b.next_due_date) === wd.key
                  );
                  if (dayList.length === 0) return null;
                  return (
                    <div key={wd.key}>
                      {renderRegisterRows(
                        dayList,
                        scope.transactions,
                        `${wd.full} रजिस्टर शीट`
                      )}
                    </div>
                  );
                })}
              </div>
            );
          })()}

          <div className="mt-6 border-t border-slate-200 pt-3 text-center text-[10px] font-semibold text-slate-400">
            Generated by KhaataBook • कलेक्शन: {collectorName}
          </div>
        </div>
      </div>
    </div>
  );
}
