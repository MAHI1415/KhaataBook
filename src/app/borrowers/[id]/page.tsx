"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { BorrowerFormModal } from "@/components/BorrowerFormModal";
import { EditTransactionModal } from "@/components/EditTransactionModal";
import { PaymentModal, PaymentPreset } from "@/components/PaymentModal";
import { PdfReportModal, PdfScope } from "@/components/PdfReportModal";
import {
  buildWhatsAppReminderUrl,
  DEFAULT_COLLECTOR_NAME,
  formatINR,
  formatShortDate,
  getBorrowerBadgeInfo,
  getBorrowerCycleBreakdown,
  getOverdueDays,
  getTodayISO,
  getWeekdayInfo,
  normalizePhoneForTel,
  parseKistPlan,
  stripKistTag,
} from "@/lib/calculations";
import {
  deleteBorrower,
  deleteTransaction,
  fetchBorrowerById,
  fetchTransactionsForBorrower,
  recordPayment,
  updateBorrower,
  updateTransaction,
  UpdateTransactionInput,
} from "@/lib/dataService";
import {
  Borrower,
  BorrowerFormValues,
  RecordPaymentInput,
  Transaction,
} from "@/types/khaata";
import {
  AlertTriangle,
  ArrowDownLeft,
  ArrowLeft,
  ArrowUpRight,
  Calendar,
  CheckCircle2,
  Edit3,
  FileText,
  MessageCircle,
  Phone,
  ShieldCheck,
  Trash2,
} from "lucide-react";

export default function BorrowerDetailPage() {
  const params = useParams<{ id: string }>();
  const router = useRouter();
  const borrowerId = params?.id;

  const [borrower, setBorrower] = useState<Borrower | null>(null);
  const [transactions, setTransactions] = useState<Transaction[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [toast, setToast] = useState<string | null>(null);

  const [isPaymentOpen, setIsPaymentOpen] = useState(false);
  const [paymentPreset, setPaymentPreset] = useState<PaymentPreset | undefined>(
    undefined
  );
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [editingTx, setEditingTx] = useState<Transaction | null>(null);
  const [pdfScope, setPdfScope] = useState<PdfScope | null>(null);
  const [confirmDeleteBorrower, setConfirmDeleteBorrower] = useState(false);
  const [collectorName, setCollectorName] = useState(DEFAULT_COLLECTOR_NAME);

  useEffect(() => {
    if (typeof window !== "undefined") {
      const saved = window.localStorage.getItem("khaata_collector_name");
      if (saved && saved.trim()) setCollectorName(saved.trim());
    }
  }, []);

  const todayISO = getTodayISO();

  const showToast = useCallback((msg: string) => {
    setToast(msg);
    setTimeout(() => {
      setToast((prev) => (prev === msg ? null : prev));
    }, 3000);
  }, []);

  const loadBorrowerData = useCallback(async () => {
    if (!borrowerId) return;
    try {
      setError(null);
      const [b, txs] = await Promise.all([
        fetchBorrowerById(borrowerId),
        fetchTransactionsForBorrower(borrowerId),
      ]);
      setBorrower(b);
      setTransactions(txs);
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to load borrower details."
      );
    } finally {
      setLoading(false);
    }
  }, [borrowerId]);

  useEffect(() => {
    loadBorrowerData();
  }, [loadBorrowerData]);

  const handleRecordPayment = async (input: RecordPaymentInput) => {
    const { borrower: updated, transaction } = await recordPayment(input);
    setBorrower(updated);
    setTransactions((prev) => [transaction, ...prev]);
    showToast("Payment recorded & due date updated");
  };

  const handleUpdateBorrower = async (values: BorrowerFormValues) => {
    if (!borrower) return;
    const updated = await updateBorrower(borrower.id, values);
    setBorrower(updated);
    showToast("Borrower details updated");
  };

  const handleDeleteBorrower = async () => {
    if (!borrower) return;
    try {
      await deleteBorrower(borrower.id);
      router.push("/");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to delete borrower."
      );
    }
  };

  const handleDeleteTransaction = async (tx: Transaction) => {
    if (tx.type === "disbursement") return;
    const confirmed = window.confirm(
      `Remove this ${formatINR(tx.amount)} payment entry and restore the previous balance?`
    );
    if (!confirmed) return;

    try {
      const updated = await deleteTransaction(tx);
      setBorrower(updated);
      setTransactions((prev) => prev.filter((item) => item.id !== tx.id));
      showToast("Payment entry removed & balance restored");
    } catch (err) {
      setError(
        err instanceof Error ? err.message : "Failed to remove transaction."
      );
    }
  };

  const handleUpdateTransaction = async (
    tx: Transaction,
    values: UpdateTransactionInput
  ) => {
    const { borrower: updated, transaction: nextTx } = await updateTransaction(
      tx,
      values
    );
    setBorrower(updated);
    setTransactions((prev) =>
      prev.map((item) => (item.id === nextTx.id ? nextTx : item))
    );
    showToast("Payment entry updated & balance recalculated");
  };

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F8FAFC] p-4">
        <div className="mx-auto max-w-lg space-y-4">
          <div className="h-12 animate-pulse rounded-xl bg-white" />
          <div className="h-52 animate-pulse rounded-3xl bg-emerald-950/20" />
          <div className="h-64 animate-pulse rounded-2xl bg-white" />
        </div>
      </div>
    );
  }

  if (!borrower) {
    return (
      <div className="flex min-h-screen flex-col items-center justify-center bg-[#F8FAFC] px-4 text-center">
        <p className="text-base font-bold text-[#0F172A]">
          Borrower record not found
        </p>
        <p className="mt-1 text-xs text-slate-500">
          This account may have been deleted or belongs to another browser.
        </p>
        <Link
          href="/"
          className="mt-4 inline-flex min-h-[42px] items-center gap-2 rounded-xl bg-[#064E3B] px-4 text-xs font-bold text-white"
        >
          <ArrowLeft className="h-4 w-4" />
          Back to KhaataBook
        </Link>
      </div>
    );
  }

  const badge = getBorrowerBadgeInfo(borrower, todayISO);
  const breakdown = getBorrowerCycleBreakdown(borrower, todayISO);
  const kist = parseKistPlan(borrower);
  const lateDays = getOverdueDays(borrower, todayISO);
  const dueDay = getWeekdayInfo(borrower.next_due_date);
  const cleanNotes = stripKistTag(borrower.notes);
  const telHref = normalizePhoneForTel(borrower.phone);
  const whatsappUrl = buildWhatsAppReminderUrl(
    borrower,
    todayISO,
    collectorName
  );
  const isSettled = borrower.remaining_principal <= 0;

  const totalCollected =
    borrower.total_principal_collected +
    borrower.total_interest_collected +
    (borrower.total_penalty_collected || 0);

  const badgePill = {
    emerald: "bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/30",
    amber: "bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/30",
    red: "bg-rose-400/25 text-rose-100 ring-1 ring-rose-300/40",
    slate: "bg-emerald-400/25 text-emerald-100 ring-1 ring-emerald-300/40",
  }[badge.tone];

  const kistPct = kist
    ? Math.min(
        100,
        Math.round((kist.paidInstallments / kist.totalInstallments) * 100)
      )
    : 0;

  return (
    <div className="min-h-screen bg-[#F8FAFC] pb-14">
      <header className="sticky top-0 z-30 border-b border-slate-200/80 bg-white/95 backdrop-blur-md">
        <div className="mx-auto flex max-w-lg items-center justify-between gap-2 px-4 py-3">
          <div className="flex min-w-0 items-center gap-2.5">
            <Link
              href="/"
              aria-label="Back to borrower list"
              className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            >
              <ArrowLeft className="h-5 w-5" />
            </Link>
            <div className="min-w-0">
              <h1 className="truncate text-base font-extrabold text-[#0F172A]">
                {borrower.name}
              </h1>
              <p className="text-xs font-medium text-slate-500 tabular-nums">
                {borrower.phone ? `${borrower.phone} • ` : ""}
                {dueDay.full}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() =>
                setPdfScope({
                  type: "person",
                  borrower,
                  transactions,
                })
              }
              aria-label="Download Person PDF"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-emerald-200 bg-emerald-50 px-3 text-xs font-bold text-[#064E3B] hover:bg-emerald-100"
            >
              <FileText className="h-3.5 w-3.5" />
              PDF
            </button>
            <button
              type="button"
              onClick={() => setIsEditOpen(true)}
              aria-label="Edit borrower"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-slate-200 bg-white px-3 text-xs font-bold text-[#064E3B] hover:bg-emerald-50"
            >
              <Edit3 className="h-3.5 w-3.5" />
              Edit
            </button>
            <button
              type="button"
              onClick={() => setConfirmDeleteBorrower((v) => !v)}
              aria-label="Delete borrower"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-rose-200 bg-rose-50 text-rose-600 hover:bg-rose-100"
            >
              <Trash2 className="h-4 w-4" />
            </button>
          </div>
        </div>
      </header>

      <main className="mx-auto max-w-lg space-y-4 px-4 pt-4">
        {error && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-3.5 text-xs font-semibold text-rose-800">
            {error}
          </div>
        )}

        {confirmDeleteBorrower && (
          <div className="rounded-2xl border border-rose-200 bg-rose-50 p-4">
            <p className="text-xs font-bold text-rose-900">
              Delete {borrower.name} and all payment history?
            </p>
            <p className="mt-1 text-xs text-rose-700">
              This action cannot be undone.
            </p>
            <div className="mt-3 flex gap-2">
              <button
                type="button"
                onClick={() => setConfirmDeleteBorrower(false)}
                className="min-h-[38px] flex-1 rounded-xl border border-slate-200 bg-white text-xs font-bold text-slate-700"
              >
                Cancel
              </button>
              <button
                type="button"
                onClick={handleDeleteBorrower}
                className="min-h-[38px] flex-1 rounded-xl bg-rose-600 text-xs font-bold text-white"
              >
                Confirm Delete
              </button>
            </div>
          </div>
        )}

        {/* Person Hero Dashboard Card */}
        <section className="rounded-3xl bg-gradient-to-br from-[#064E3B] via-[#064E3B] to-[#047857] p-5 text-white shadow-card">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200/90">
                {kist
                  ? "Abhi Aur Kitna Dena Hai (Total Left)"
                  : "Baaki Mool (Remaining Principal)"}
              </p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight tabular-nums">
                {kist
                  ? formatINR(
                      kist.totalRemainingPayable + breakdown.accruedPenalty
                    )
                  : formatINR(borrower.remaining_principal)}
              </p>
              <p className="mt-0.5 text-xs text-emerald-100/80 tabular-nums">
                Original Mool diya: {formatINR(borrower.principal_amount)}
                {kist
                  ? ` • Kul Wapas: ${formatINR(kist.totalExpectedReturn)}`
                  : ""}
              </p>
            </div>

            <div className="flex flex-col items-end">
              <span
                className={`rounded-full px-3 py-1 text-xs font-bold ${badgePill}`}
              >
                {badge.label}
              </span>
              <span className="mt-1 text-[11px] font-medium text-emerald-100/85">
                {badge.detail}
              </span>
            </div>
          </div>

          {/* Kist Progress Bar */}
          {kist && (
            <div className="mt-4 rounded-2xl bg-black/15 p-3">
              <div className="flex items-center justify-between text-xs font-bold">
                <span className="text-emerald-200">
                  Kist Progress: {kist.paidInstallments} /{" "}
                  {kist.totalInstallments} Paid
                </span>
                <span className="text-white tabular-nums">
                  {kist.remainingInstallments} Baaki ({kistPct}%)
                </span>
              </div>
              <div className="mt-2 h-2 w-full overflow-hidden rounded-full bg-white/20">
                <div
                  className="h-full rounded-full bg-emerald-300 transition-all"
                  style={{ width: `${kistPct}%` }}
                />
              </div>
            </div>
          )}

          <div className="mt-4 grid grid-cols-3 gap-2 rounded-2xl bg-white/10 p-3 backdrop-blur-sm">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100/75">
                {kist
                  ? `Per ${borrower.frequency === "weekly" ? "Wk" : "Mo"} Kist`
                  : borrower.frequency === "weekly"
                    ? "Weekly Byaj"
                    : "Monthly Byaj"}
              </p>
              <p className="mt-0.5 text-sm font-extrabold tabular-nums">
                {formatINR(breakdown.cycleTotalDue)}
              </p>
              <p className="text-[10px] text-emerald-200/85 tabular-nums">
                {kist
                  ? `${formatINR(breakdown.cyclePrincipalDue)}M + ${formatINR(
                      breakdown.cycleInterestDue
                    )}B`
                  : borrower.interest_type === "rate"
                    ? `${borrower.interest_rate}%`
                    : "Fixed"}
              </p>
            </div>

            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100/75">
                Abhi Tak Mila
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-emerald-300 tabular-nums">
                {formatINR(totalCollected)}
              </p>
              <p className="text-[10px] text-emerald-200/85 tabular-nums">
                Byaj: {formatINR(borrower.total_interest_collected)}
              </p>
            </div>

            <div className="text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100/75">
                Next Due ({dueDay.short})
              </p>
              <p className="mt-0.5 text-sm font-extrabold tabular-nums">
                {isSettled
                  ? "Settled"
                  : formatShortDate(borrower.next_due_date)}
              </p>
              <p className="text-[10px] capitalize text-emerald-200/85">
                {borrower.daily_penalty_amount > 0
                  ? `${formatINR(borrower.daily_penalty_amount)}/d late`
                  : borrower.frequency}
              </p>
            </div>
          </div>

          {breakdown.accruedPenalty > 0 && (
            <div className="mt-3 flex items-center justify-between rounded-xl bg-rose-500/25 px-3 py-2 text-xs text-rose-100 ring-1 ring-rose-300/30">
              <span className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-3.5 w-3.5" />
                Overdue {lateDays}d Late Penalty
              </span>
              <span className="font-extrabold tabular-nums">
                +{formatINR(breakdown.accruedPenalty)} (Due:{" "}
                {formatINR(breakdown.totalDueWithPenalty)})
              </span>
            </div>
          )}

          {cleanNotes && (
            <p className="mt-3 rounded-xl bg-black/15 px-3 py-2 text-xs text-emerald-50">
              Note: {cleanNotes}
            </p>
          )}
        </section>

        {/* Individual Person Dashboard — Simple 4-Box Summary */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card">
          <div className="flex items-center justify-between gap-2">
            <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
              {borrower.name} — Person Dashboard
            </h2>
            <button
              type="button"
              onClick={() => setIsEditOpen(true)}
              className="inline-flex items-center gap-1 rounded-lg bg-emerald-50 px-2.5 py-1 text-[11px] font-bold text-[#064E3B] ring-1 ring-emerald-200 hover:bg-emerald-100"
            >
              <Edit3 className="h-3 w-3" />
              Edit Name / Plan
            </button>
          </div>
          <div className="mt-3 grid grid-cols-2 gap-2.5 text-xs">
            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[10px] font-bold uppercase text-slate-400">
                1. Diya Hua Mool
              </p>
              <p className="mt-1 text-base font-extrabold text-[#0F172A] tabular-nums">
                {formatINR(borrower.principal_amount)}
              </p>
              <p className="text-[11px] font-semibold text-slate-500 tabular-nums">
                {kist
                  ? `Kul Wapas: ${formatINR(kist.totalExpectedReturn)}`
                  : `${borrower.frequency} cycle`}
              </p>
            </div>

            <div className="rounded-xl bg-emerald-50/70 p-3">
              <p className="text-[10px] font-bold uppercase text-emerald-700/80">
                2. Abhi Tak Mila
              </p>
              <p className="mt-1 text-base font-extrabold text-[#064E3B] tabular-nums">
                {formatINR(totalCollected)}
              </p>
              <p className="text-[11px] font-semibold text-emerald-800/80 tabular-nums">
                M: {formatINR(borrower.total_principal_collected)} • B:{" "}
                {formatINR(borrower.total_interest_collected)}
              </p>
            </div>

            <div className="rounded-xl bg-amber-50/70 p-3">
              <p className="text-[10px] font-bold uppercase text-amber-800/80">
                3. Abhi Baaki Hai
              </p>
              <p className="mt-1 text-base font-extrabold text-amber-900 tabular-nums">
                {kist
                  ? formatINR(
                      kist.totalRemainingPayable + breakdown.accruedPenalty
                    )
                  : formatINR(borrower.remaining_principal)}
              </p>
              <p className="text-[11px] font-semibold text-amber-800/80 tabular-nums">
                M: {formatINR(borrower.remaining_principal)}
                {kist
                  ? ` • B: ${formatINR(kist.remainingInterestExpected)}`
                  : ""}
              </p>
            </div>

            <div className="rounded-xl bg-slate-50 p-3">
              <p className="text-[10px] font-bold uppercase text-slate-400">
                4. Har {borrower.frequency === "weekly" ? "Hafte" : "Mahine"}
              </p>
              <p className="mt-1 text-base font-extrabold text-[#0F172A] tabular-nums">
                {isSettled ? "₹0 (Closed)" : formatINR(breakdown.cycleTotalDue)}
              </p>
              <p className="text-[11px] font-semibold text-slate-500 tabular-nums">
                {isSettled
                  ? "Hisaab Chukta ✓"
                  : `M: ${formatINR(breakdown.cyclePrincipalDue)} • B: ${formatINR(
                      breakdown.cycleInterestDue
                    )}`}
              </p>
            </div>
          </div>
        </section>

        {/* Primary Action Buttons */}
        <section className="space-y-2.5">
          {!isSettled && (
            <div className="grid grid-cols-1 gap-2 sm:grid-cols-2">
              <button
                type="button"
                onClick={() => {
                  setPaymentPreset(kist ? "kist" : "interest");
                  setIsPaymentOpen(true);
                }}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl bg-[#10B981] px-4 text-sm font-extrabold text-[#022c22] shadow-sm transition hover:bg-emerald-400 active:scale-[0.99]"
              >
                <CheckCircle2 className="h-5 w-5" />
                Collect ({formatINR(breakdown.totalDueWithPenalty)})
              </button>

              <button
                type="button"
                onClick={() => {
                  setPaymentPreset("full_close");
                  setIsPaymentOpen(true);
                }}
                className="flex min-h-[50px] w-full items-center justify-center gap-2 rounded-2xl border border-[#064E3B] bg-[#064E3B] px-4 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#047857] active:scale-[0.99]"
              >
                <ShieldCheck className="h-5 w-5 text-emerald-300" />
                Full Settlement ✓
              </button>
            </div>
          )}

          {telHref ? (
            <div className="grid grid-cols-2 gap-2.5">
              <a
                href={`tel:${telHref}`}
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white text-xs font-bold text-slate-700 shadow-card transition hover:bg-slate-50"
              >
                <Phone className="h-4 w-4 text-slate-500" />
                Call ({borrower.phone})
              </a>
              <a
                href={whatsappUrl}
                target="_blank"
                rel="noopener noreferrer"
                className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 text-xs font-bold text-[#064E3B] shadow-card transition hover:bg-emerald-100"
              >
                <MessageCircle className="h-4 w-4 text-[#10B981]" />
                WhatsApp (हिंदी)
              </a>
            </div>
          ) : (
            <button
              type="button"
              onClick={() => setIsEditOpen(true)}
              className="flex min-h-[44px] w-full items-center justify-center gap-2 rounded-2xl border border-dashed border-slate-300 bg-white text-xs font-bold text-slate-600 hover:bg-slate-50"
            >
              <Phone className="h-4 w-4 text-slate-400" />
              + Add Mobile Number for Call &amp; WhatsApp
            </button>
          )}
        </section>

        {/* 1-10 Kist Boxes Grid (Matching Notebook Register) */}
        {kist && (() => {
          const paymentList = [...transactions]
            .filter((t) => t.type !== "disbursement")
            .sort((a, b) => a.payment_date.localeCompare(b.payment_date));
          const slots = Array.from({ length: kist.totalInstallments }, (_, i) => i);
          return (
            <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card">
              <div className="mb-3 flex items-center justify-between">
                <h2 className="text-xs font-extrabold uppercase tracking-wider text-slate-500">
                  1 – {kist.totalInstallments} Kist Sheet
                </h2>
                <span className="text-[11px] font-bold text-[#064E3B]">
                  {paymentList.length} / {kist.totalInstallments} Jama
                </span>
              </div>
              <div className="grid grid-cols-5 gap-2">
                {slots.map((idx) => {
                  const tx = paymentList[idx];
                  const isPartial =
                    tx && tx.amount < kist.installmentAmount;
                  return (
                    <button
                      key={idx}
                      type="button"
                      onClick={() => {
                        if (tx) {
                          setEditingTx(tx);
                        } else if (!isSettled) {
                          setPaymentPreset("kist");
                          setIsPaymentOpen(true);
                        }
                      }}
                      className={`rounded-xl border p-2 text-center tabular-nums transition ${
                        tx
                          ? isPartial
                            ? "border-amber-300 bg-amber-50 text-amber-900 hover:bg-amber-100"
                            : "border-emerald-200 bg-emerald-50/80 text-[#064E3B] hover:bg-emerald-100"
                          : "border-dashed border-slate-200 bg-slate-50/60 text-slate-400 hover:border-emerald-300"
                      }`}
                    >
                      <p className="text-[10px] font-bold">Kist {idx + 1}</p>
                      <p className="mt-0.5 text-xs font-extrabold">
                        {tx ? formatINR(tx.amount) : "—"}
                      </p>
                      <p className="mt-0.5 text-[9px]">
                        {tx ? formatShortDate(tx.payment_date).slice(0, 6) : "Baaki"}
                      </p>
                    </button>
                  );
                })}
              </div>
            </section>
          );
        })()}

        {/* Payment History Timeline */}
        <section className="rounded-2xl border border-slate-200/80 bg-white p-4 shadow-card">
          <div className="mb-4 flex items-center justify-between">
            <div>
              <h2 className="text-sm font-extrabold text-[#0F172A]">
                Payment History
              </h2>
              <p className="text-[11px] text-slate-500">
                Started {formatShortDate(borrower.start_date)} •{" "}
                {transactions.length} entries
              </p>
            </div>
            <Calendar className="h-4 w-4 text-slate-400" />
          </div>

          {transactions.length === 0 ? (
            <p className="py-6 text-center text-xs text-slate-500">
              No transactions recorded yet.
            </p>
          ) : (
            <ol className="relative space-y-4 border-l-2 border-slate-100 pl-4">
              {transactions.map((tx) => {
                const isDisbursement = tx.type === "disbursement";
                const dotColor = isDisbursement
                  ? "bg-slate-400"
                  : tx.type === "principal"
                    ? "bg-amber-500"
                    : "bg-[#10B981]";

                const typeLabel =
                  tx.type === "disbursement"
                    ? "Loan Given"
                    : tx.type === "both"
                      ? "Kist (Mool + Byaj)"
                      : tx.type === "principal"
                        ? "Principal Repaid"
                        : "Interest Received";

                return (
                  <li key={tx.id} className="relative">
                    <span
                      className={`absolute -left-[21px] top-1.5 h-2.5 w-2.5 rounded-full ring-4 ring-white ${dotColor}`}
                    />
                    <div className="flex items-start justify-between gap-2 rounded-xl bg-slate-50/80 p-3">
                      <div className="min-w-0">
                        <div className="flex items-center gap-1.5">
                          {isDisbursement ? (
                            <ArrowUpRight className="h-3.5 w-3.5 text-slate-500" />
                          ) : (
                            <ArrowDownLeft className="h-3.5 w-3.5 text-[#10B981]" />
                          )}
                          <span className="text-xs font-bold text-[#0F172A]">
                            {typeLabel}
                          </span>
                        </div>
                        <p className="mt-0.5 text-[11px] font-medium text-slate-500">
                          {formatShortDate(tx.payment_date)}
                          {tx.notes ? ` • ${tx.notes}` : ""}
                        </p>
                        {!isDisbursement &&
                          (tx.principal_amount > 0 ||
                            tx.interest_amount > 0 ||
                            (tx.penalty_amount || 0) > 0) && (
                            <p className="mt-1 text-[11px] font-semibold text-slate-600 tabular-nums">
                              Mool: {formatINR(tx.principal_amount)} • Byaj:{" "}
                              {formatINR(tx.interest_amount)}
                              {(tx.penalty_amount || 0) > 0
                                ? ` • Pen: ${formatINR(tx.penalty_amount)}`
                                : ""}
                            </p>
                          )}
                      </div>

                      <div className="flex shrink-0 items-center gap-1.5">
                        <span
                          className={`text-sm font-extrabold tabular-nums ${
                            isDisbursement
                              ? "text-slate-700"
                              : "text-[#064E3B]"
                          }`}
                        >
                          {isDisbursement ? "" : "+"}
                          {formatINR(tx.amount)}
                        </span>
                        {!isDisbursement && (
                          <>
                            <button
                              type="button"
                              onClick={() => setEditingTx(tx)}
                              title="Edit payment entry"
                              aria-label="Edit payment entry"
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-emerald-50 hover:text-[#064E3B]"
                            >
                              <Edit3 className="h-3.5 w-3.5" />
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteTransaction(tx)}
                              title="Undo / delete entry"
                              aria-label="Delete payment entry"
                              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </>
                        )}
                      </div>
                    </div>
                  </li>
                );
              })}
            </ol>
          )}
        </section>
      </main>

      {toast && (
        <div className="pointer-events-none fixed inset-x-0 bottom-6 z-50 flex justify-center px-4">
          <div className="inline-flex items-center gap-2 rounded-full bg-slate-900 px-4 py-2.5 text-xs font-bold text-white shadow-lg">
            <CheckCircle2 className="h-4 w-4 text-emerald-400" />
            {toast}
          </div>
        </div>
      )}

      <PaymentModal
        isOpen={isPaymentOpen}
        borrower={borrower}
        initialPreset={paymentPreset}
        onClose={() => setIsPaymentOpen(false)}
        onConfirm={handleRecordPayment}
      />

      <BorrowerFormModal
        isOpen={isEditOpen}
        editingBorrower={borrower}
        onClose={() => setIsEditOpen(false)}
        onSave={handleUpdateBorrower}
      />

      <EditTransactionModal
        isOpen={Boolean(editingTx)}
        transaction={editingTx}
        onClose={() => setEditingTx(null)}
        onSave={handleUpdateTransaction}
      />

      <PdfReportModal
        scope={pdfScope}
        collectorName={collectorName}
        onClose={() => setPdfScope(null)}
      />
    </div>
  );
}
