"use client";

import { useCallback, useEffect, useState } from "react";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { BorrowerFormModal } from "@/components/BorrowerFormModal";
import { PaymentModal } from "@/components/PaymentModal";
import {
  buildWhatsAppReminderUrl,
  calculateAccruedPenalty,
  calculateBorrowerRecurringInterest,
  formatINR,
  formatShortDate,
  getBorrowerBadgeInfo,
  getOverdueDays,
  getTodayISO,
} from "@/lib/calculations";
import {
  deleteBorrower,
  deleteTransaction,
  fetchBorrowerById,
  fetchTransactionsForBorrower,
  recordPayment,
  updateBorrower,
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
  MessageCircle,
  Phone,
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
  const [isEditOpen, setIsEditOpen] = useState(false);
  const [confirmDeleteBorrower, setConfirmDeleteBorrower] = useState(false);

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
  const recurringInterest = calculateBorrowerRecurringInterest(borrower);
  const accruedPenalty = calculateAccruedPenalty(borrower, todayISO);
  const lateDays = getOverdueDays(borrower, todayISO);
  const whatsappUrl = buildWhatsAppReminderUrl(borrower, todayISO);
  const isSettled = borrower.remaining_principal <= 0;

  const badgePill = {
    emerald: "bg-emerald-400/20 text-emerald-200 ring-1 ring-emerald-300/30",
    amber: "bg-amber-400/20 text-amber-200 ring-1 ring-amber-300/30",
    red: "bg-rose-400/25 text-rose-100 ring-1 ring-rose-300/40",
    slate: "bg-emerald-400/25 text-emerald-100 ring-1 ring-emerald-300/40",
  }[badge.tone];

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
                {borrower.phone}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-1.5">
            <button
              type="button"
              onClick={() => setIsEditOpen(true)}
              aria-label="Edit borrower"
              className="flex h-10 w-10 items-center justify-center rounded-xl border border-slate-200 bg-white text-slate-700 hover:bg-slate-50"
            >
              <Edit3 className="h-4 w-4" />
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

        <section className="rounded-3xl bg-gradient-to-br from-[#064E3B] via-[#064E3B] to-[#047857] p-5 text-white shadow-card">
          <div className="flex items-start justify-between gap-3">
            <div>
              <p className="text-xs font-semibold uppercase tracking-wider text-emerald-200/90">
                Remaining Principal
              </p>
              <p className="mt-1 text-3xl font-extrabold tracking-tight tabular-nums">
                {formatINR(borrower.remaining_principal)}
              </p>
              <p className="mt-0.5 text-xs text-emerald-100/80 tabular-nums">
                Original lent: {formatINR(borrower.principal_amount)}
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

          <div className="mt-5 grid grid-cols-3 gap-2 rounded-2xl bg-white/10 p-3 backdrop-blur-sm">
            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100/75">
                {borrower.frequency === "weekly" ? "Weekly Int." : "Monthly Int."}
              </p>
              <p className="mt-0.5 text-sm font-extrabold tabular-nums">
                {formatINR(recurringInterest)}
              </p>
              <p className="text-[10px] text-emerald-200/80">
                {borrower.interest_type === "rate"
                  ? `${borrower.interest_rate}% / ${
                      borrower.frequency === "weekly" ? "wk" : "mo"
                    }`
                  : "Fixed"}
              </p>
            </div>

            <div>
              <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100/75">
                Int. Collected
              </p>
              <p className="mt-0.5 text-sm font-extrabold text-emerald-300 tabular-nums">
                {formatINR(borrower.total_interest_collected)}
              </p>
              <p className="text-[10px] text-emerald-200/80">
                Pen: {formatINR(borrower.total_penalty_collected || 0)}
              </p>
            </div>

            <div className="text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-emerald-100/75">
                Next Due
              </p>
              <p className="mt-0.5 text-sm font-extrabold tabular-nums">
                {isSettled
                  ? "Settled"
                  : formatShortDate(borrower.next_due_date)}
              </p>
              <p className="text-[10px] capitalize text-emerald-200/80">
                {borrower.daily_penalty_amount > 0
                  ? `${formatINR(borrower.daily_penalty_amount)}/d late fee`
                  : borrower.frequency}
              </p>
            </div>
          </div>

          {accruedPenalty > 0 && (
            <div className="mt-3 flex items-center justify-between rounded-xl bg-rose-500/25 px-3 py-2 text-xs text-rose-100 ring-1 ring-rose-300/30">
              <span className="flex items-center gap-1.5 font-bold">
                <AlertTriangle className="h-3.5 w-3.5" />
                Overdue {lateDays}d Late Penalty
              </span>
              <span className="font-extrabold tabular-nums">
                +{formatINR(accruedPenalty)} (Due: {formatINR(recurringInterest + accruedPenalty)})
              </span>
            </div>
          )}

          {borrower.notes && (
            <p className="mt-3 rounded-xl bg-black/15 px-3 py-2 text-xs text-emerald-50">
              Note: {borrower.notes}
            </p>
          )}
        </section>

        <section className="space-y-2.5">
          {!isSettled && (
            <button
              type="button"
              onClick={() => setIsPaymentOpen(true)}
              className="flex min-h-[52px] w-full items-center justify-center gap-2 rounded-2xl bg-[#10B981] px-4 text-sm font-extrabold text-[#022c22] shadow-sm transition hover:bg-emerald-400 active:scale-[0.99]"
            >
              <CheckCircle2 className="h-5 w-5" />
              Mark Payment Received
            </button>
          )}

          <div className="grid grid-cols-2 gap-2.5">
            <a
              href={`tel:${borrower.phone}`}
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-slate-200 bg-white text-xs font-bold text-slate-700 shadow-card transition hover:bg-slate-50"
            >
              <Phone className="h-4 w-4 text-slate-500" />
              Call Borrower
            </a>
            <a
              href={whatsappUrl}
              target="_blank"
              rel="noopener noreferrer"
              className="flex min-h-[46px] items-center justify-center gap-2 rounded-2xl border border-emerald-200 bg-emerald-50 text-xs font-bold text-[#064E3B] shadow-card transition hover:bg-emerald-100"
            >
              <MessageCircle className="h-4 w-4 text-[#10B981]" />
              WhatsApp Reminder
            </a>
          </div>
        </section>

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
                      ? "Interest + Principal"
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
                        {(tx.type === "both" || (tx.penalty_amount || 0) > 0) && (
                          <p className="mt-1 text-[11px] font-semibold text-slate-600 tabular-nums">
                            Int: {formatINR(tx.interest_amount)}
                            {tx.principal_amount > 0
                              ? ` • Prin: ${formatINR(tx.principal_amount)}`
                              : ""}
                            {(tx.penalty_amount || 0) > 0
                              ? ` • Pen: ${formatINR(tx.penalty_amount)}`
                              : ""}
                          </p>
                        )}
                      </div>

                      <div className="flex shrink-0 items-center gap-2">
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
                          <button
                            type="button"
                            onClick={() => handleDeleteTransaction(tx)}
                            title="Undo / delete entry"
                            aria-label="Delete payment entry"
                            className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 transition hover:bg-rose-50 hover:text-rose-600"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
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
        onClose={() => setIsPaymentOpen(false)}
        onConfirm={handleRecordPayment}
      />

      <BorrowerFormModal
        isOpen={isEditOpen}
        editingBorrower={borrower}
        onClose={() => setIsEditOpen(false)}
        onSave={handleUpdateBorrower}
      />
    </div>
  );
}
